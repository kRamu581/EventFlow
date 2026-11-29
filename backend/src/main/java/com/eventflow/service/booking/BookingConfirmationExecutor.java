package com.eventflow.service.booking;

import com.eventflow.dto.booking.BookingResponse;
import com.eventflow.entity.Booking;
import com.eventflow.entity.Event;
import com.eventflow.entity.Hold;
import com.eventflow.enums.BookingStatus;
import com.eventflow.enums.HoldStatus;
import com.eventflow.exception.ConcurrentHoldConfirmationException;
import com.eventflow.exception.InvalidHoldException;
import com.eventflow.exception.ResourceNotFoundException;
import com.eventflow.exception.UnauthorizedOperationException;
import com.eventflow.repository.BookingRepository;
import com.eventflow.repository.EventInventoryRepository;
import com.eventflow.repository.HoldRepository;
import com.eventflow.security.UserPrincipal;
import com.eventflow.service.hold.HoldService;
import com.eventflow.service.idempotency.IdempotencyService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Slf4j
@Component
public class BookingConfirmationExecutor {

    private final BookingRepository bookingRepository;
    private final HoldRepository holdRepository;
    private final EventInventoryRepository inventoryRepository;
    private final HoldService holdService;
    private final IdempotencyService idempotencyService;

    @Autowired
    public BookingConfirmationExecutor(
            BookingRepository bookingRepository,
            HoldRepository holdRepository,
            EventInventoryRepository inventoryRepository,
            HoldService holdService,
            IdempotencyService idempotencyService
    ) {
        this.bookingRepository = bookingRepository;
        this.holdRepository = holdRepository;
        this.inventoryRepository = inventoryRepository;
        this.holdService = holdService;
        this.idempotencyService = idempotencyService;
    }

    /**
     * Executes the booking confirmation lifecycle in its own dedicated transaction.
     * If this transaction fails due to a unique constraint or concurrency collision,
     * it rolls back independently without polluting the caller's context.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public BookingResponse executeConfirmation(
            String holdIdentifier,
            String idempotencyKey,
            String fingerprint,
            UserPrincipal principal
    ) {
        Hold hold = findHoldByIdentifier(holdIdentifier);

        // G4: Ownership validation
        if (!hold.getUser().getId().equals(principal.getId())) {
            throw new UnauthorizedOperationException("You do not have permission to confirm this hold");
        }

        Instant now = Instant.now();

        // Check if hold is already confirmed concurrently
        if (hold.getStatus() == HoldStatus.CONFIRMED) {
            throw new ConcurrentHoldConfirmationException(hold.getId(), "Hold is already in CONFIRMED status");
        }

        // G2: Validate hold is still active and not expired (inclusive boundary: now >= expiresAt)
        if (hold.getStatus() != HoldStatus.ACTIVE || !now.isBefore(hold.getExpiresAt())) {
            holdService.expireSingleHold(hold);
            throw new InvalidHoldException("Hold is expired or not in ACTIVE status");
        }

        // G2 / G5: Atomic status transition from ACTIVE to CONFIRMED
        int transitioned = holdRepository.transitionStatusAtomic(
                hold.getId(),
                HoldStatus.ACTIVE,
                HoldStatus.CONFIRMED,
                now
        );

        if (transitioned == 0) {
            throw new ConcurrentHoldConfirmationException(hold.getId(), "Hold transition failed; state changed concurrently");
        }

        // G5: Move held_seats to booked_seats atomically (available_seats remains unchanged)
        int invUpdated = inventoryRepository.confirmHoldAtomic(
                hold.getEvent().getId(),
                hold.getQuantity(),
                now
        );

        if (invUpdated == 0) {
            throw new IllegalStateException("Failed to move held seats to booked seats; inventory invariant violated");
        }

        hold.setStatus(HoldStatus.CONFIRMED);
        hold.setUpdatedAt(now);

        // Create exactly one Booking (protected by UNIQUE constraint on hold_id in PostgreSQL)
        Booking booking = Booking.builder()
                .bookingReference(UUID.randomUUID().toString())
                .hold(hold)
                .user(hold.getUser())
                .event(hold.getEvent())
                .quantity(hold.getQuantity())
                .status(BookingStatus.CONFIRMED)
                .createdAt(now)
                .updatedAt(now)
                .build();

        Booking savedBooking = bookingRepository.save(booking);
        BookingResponse response = mapToResponse(savedBooking);

        // Record idempotency result in the same transaction
        idempotencyService.recordSuccess(
                hold.getUser(),
                "CONFIRM_BOOKING",
                idempotencyKey,
                fingerprint,
                response
        );

        log.info("Booking confirmed: bookingRef={}, holdRef={}, qty={}",
                savedBooking.getBookingReference(), hold.getHoldReference(), hold.getQuantity());

        return response;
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

    public BookingResponse mapToResponse(Booking booking) {
        Event event = booking.getEvent();
        return BookingResponse.builder()
                .id(booking.getId())
                .bookingReference(booking.getBookingReference())
                .holdReference(booking.getHold().getHoldReference())
                .eventId(event.getId())
                .eventTitle(event.getTitle())
                .userId(booking.getUser().getId())
                .quantity(booking.getQuantity())
                .status(booking.getStatus())
                .createdAt(booking.getCreatedAt())
                .updatedAt(booking.getUpdatedAt())
                .build();
    }
}
