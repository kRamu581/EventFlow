package com.eventflow.service.hold;

import com.eventflow.dto.hold.CreateHoldRequest;
import com.eventflow.dto.hold.HoldResponse;
import com.eventflow.entity.Event;
import com.eventflow.entity.Hold;
import com.eventflow.entity.User;
import com.eventflow.enums.HoldStatus;
import com.eventflow.exception.InvalidHoldException;
import com.eventflow.exception.ResourceNotFoundException;
import com.eventflow.exception.SeatUnavailableException;
import com.eventflow.exception.UnauthorizedOperationException;
import com.eventflow.repository.EventInventoryRepository;
import com.eventflow.repository.EventRepository;
import com.eventflow.repository.HoldRepository;
import com.eventflow.repository.UserRepository;
import com.eventflow.security.UserPrincipal;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
public class HoldService {

    private final HoldRepository holdRepository;
    private final EventInventoryRepository inventoryRepository;
    private final EventRepository eventRepository;
    private final UserRepository userRepository;
    private final long holdTtlSeconds;

    @Autowired
    public HoldService(
            HoldRepository holdRepository,
            EventInventoryRepository inventoryRepository,
            EventRepository eventRepository,
            UserRepository userRepository,
            @Value("${eventflow.hold.ttl-seconds:120}") long holdTtlSeconds
    ) {
        this.holdRepository = holdRepository;
        this.inventoryRepository = inventoryRepository;
        this.eventRepository = eventRepository;
        this.userRepository = userRepository;
        this.holdTtlSeconds = holdTtlSeconds;
    }

    /**
     * G1 / G5: Atomically places a hold on seats using database-level conditional update.
     */
    @Transactional
    public HoldResponse createHold(Long eventId, CreateHoldRequest request, UserPrincipal principal) {
        if (request.getQuantity() == null || request.getQuantity() < 1) {
            throw new IllegalArgumentException("Seat quantity must be at least 1");
        }

        Event event = eventRepository.findById(eventId)
                .orElseThrow(() -> new ResourceNotFoundException("Event", "id", eventId));

        User user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", principal.getId()));

        Instant now = Instant.now();

        // G1: Conditional atomic database update. Check affected rows!
        int updatedRows = inventoryRepository.reserveSeatsAtomic(eventId, request.getQuantity(), now);
        if (updatedRows == 0) {
            throw new SeatUnavailableException(
                    String.format("Unable to hold %d seat(s) for event '%s'. Insufficient seats available.",
                            request.getQuantity(), event.getTitle())
            );
        }

        Instant expiresAt = now.plus(holdTtlSeconds, ChronoUnit.SECONDS);

        Hold hold = Hold.builder()
                .holdReference(UUID.randomUUID().toString())
                .user(user)
                .event(event)
                .quantity(request.getQuantity())
                .status(HoldStatus.ACTIVE)
                .expiresAt(expiresAt)
                .createdAt(now)
                .updatedAt(now)
                .build();

        Hold savedHold = holdRepository.save(hold);
        log.info("Hold created: ref={}, eventId={}, qty={}, expiresAt={}",
                savedHold.getHoldReference(), eventId, request.getQuantity(), expiresAt);

        return mapToResponse(savedHold, event);
    }

    /**
     * G4: Server-side ownership verification when retrieving a hold.
     */
    @Transactional
    public HoldResponse getHold(String holdIdentifier, UserPrincipal principal) {
        Hold hold = findHoldByIdentifier(holdIdentifier);

        // Lazy expiration check (inclusive boundary: now >= expiresAt)
        if (hold.getStatus() == HoldStatus.ACTIVE && !Instant.now().isBefore(hold.getExpiresAt())) {
            expireSingleHold(hold);
        }

        if (!hold.getUser().getId().equals(principal.getId())) {
            throw new UnauthorizedOperationException("You do not have permission to access this hold");
        }

        return mapToResponse(hold, hold.getEvent());
    }

    /**
     * G4: Retrieves all holds belonging to the authenticated user.
     */
    @Transactional
    public List<HoldResponse> getMyHolds(UserPrincipal principal) {
        List<Hold> userHolds = holdRepository.findByUserIdWithEventOrderByCreatedAtDesc(principal.getId());

        // Process lazy expiration for active holds that reached or passed TTL
        Instant now = Instant.now();
        for (Hold hold : userHolds) {
            if (hold.getStatus() == HoldStatus.ACTIVE && !now.isBefore(hold.getExpiresAt())) {
                expireSingleHold(hold);
            }
        }

        return userHolds.stream()
                .map(h -> mapToResponse(h, h.getEvent()))
                .toList();
    }

    /**
     * G4 / G5: Cancels an active hold and returns inventory to available_seats exactly once.
     */
    @Transactional
    public HoldResponse cancelHold(String holdIdentifier, UserPrincipal principal) {
        Hold hold = findHoldByIdentifier(holdIdentifier);

        if (!hold.getUser().getId().equals(principal.getId())) {
            throw new UnauthorizedOperationException("You do not have permission to cancel this hold");
        }

        Instant now = Instant.now();

        if (hold.getStatus() != HoldStatus.ACTIVE) {
            throw new InvalidHoldException("Hold cannot be cancelled because it is in status: " + hold.getStatus());
        }

        if (!now.isBefore(hold.getExpiresAt())) {
            expireSingleHold(hold);
            throw new InvalidHoldException("Hold has expired and cannot be manually cancelled");
        }

        // Atomic transition from ACTIVE to CANCELLED prevents double release
        int rows = holdRepository.transitionStatusAtomic(hold.getId(), HoldStatus.ACTIVE, HoldStatus.CANCELLED, now);
        if (rows == 0) {
            throw new InvalidHoldException("Failed to cancel hold; hold state has changed concurrently");
        }

        inventoryRepository.releaseHoldAtomic(hold.getEvent().getId(), hold.getQuantity(), now);
        hold.setStatus(HoldStatus.CANCELLED);
        hold.setUpdatedAt(now);

        log.info("Hold cancelled: ref={}, releasedQty={}", hold.getHoldReference(), hold.getQuantity());
        return mapToResponse(hold, hold.getEvent());
    }

    /**
     * G2: Discovers and releases expired active holds.
     */
    @Transactional
    public int releaseExpiredHolds() {
        Instant now = Instant.now();
        List<Hold> expiredCandidates = holdRepository.findByStatusAndExpiresAtBefore(HoldStatus.ACTIVE, now);

        int releasedCount = 0;
        for (Hold hold : expiredCandidates) {
            if (expireSingleHold(hold)) {
                releasedCount++;
            }
        }
        return releasedCount;
    }

    /**
     * Atomically transitions a single hold from ACTIVE to EXPIRED and returns seats to inventory.
     * Guaranteed to execute at most once per hold.
     */
    @Transactional
    public boolean expireSingleHold(Hold hold) {
        Instant now = Instant.now();
        int transitioned = holdRepository.transitionStatusAtomic(
                hold.getId(),
                HoldStatus.ACTIVE,
                HoldStatus.EXPIRED,
                now
        );

        if (transitioned == 1) {
            inventoryRepository.releaseHoldAtomic(hold.getEvent().getId(), hold.getQuantity(), now);
            hold.setStatus(HoldStatus.EXPIRED);
            hold.setUpdatedAt(now);
            log.info("Expired hold {}: released {} seats back to event {}",
                    hold.getHoldReference(), hold.getQuantity(), hold.getEvent().getId());
            return true;
        }

        return false;
    }

    private Hold findHoldByIdentifier(String identifier) {
        try {
            Long numericId = Long.parseLong(identifier);
            return holdRepository.findByIdWithEventAndUser(numericId)
                    .orElseGet(() -> holdRepository.findByHoldReferenceWithEventAndUser(identifier)
                            .orElseThrow(() -> new ResourceNotFoundException("Hold", "id/reference", identifier)));
        } catch (NumberFormatException e) {
            return holdRepository.findByHoldReferenceWithEventAndUser(identifier)
                    .orElseThrow(() -> new ResourceNotFoundException("Hold", "reference", identifier));
        }
    }

    private HoldResponse mapToResponse(Hold hold, Event event) {
        Instant now = Instant.now();
        long remaining = Duration.between(now, hold.getExpiresAt()).getSeconds();
        if (remaining < 0 || hold.getStatus() != HoldStatus.ACTIVE) {
            remaining = 0;
        }

        return HoldResponse.builder()
                .id(hold.getId())
                .holdReference(hold.getHoldReference())
                .eventId(event.getId())
                .eventTitle(event.getTitle())
                .userId(hold.getUser().getId())
                .quantity(hold.getQuantity())
                .status(hold.getStatus())
                .createdAt(hold.getCreatedAt())
                .expiresAt(hold.getExpiresAt())
                .remainingSeconds(remaining)
                .build();
    }
}
