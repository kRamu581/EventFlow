package com.eventflow.service.booking;

import com.eventflow.dto.booking.BookingResponse;
import com.eventflow.entity.Booking;
import com.eventflow.entity.Hold;
import com.eventflow.enums.BookingStatus;
import com.eventflow.enums.HoldStatus;
import com.eventflow.enums.IdempotencyStatus;
import com.eventflow.exception.IdempotencyConflictException;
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
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
public class BookingService {

    private final BookingRepository bookingRepository;
    private final HoldRepository holdRepository;
    private final EventInventoryRepository inventoryRepository;
    private final HoldService holdService;
    private final IdempotencyService idempotencyService;
    private final BookingConfirmationExecutor confirmationExecutor;

    @Autowired
    public BookingService(
            BookingRepository bookingRepository,
            HoldRepository holdRepository,
            EventInventoryRepository inventoryRepository,
            HoldService holdService,
            IdempotencyService idempotencyService,
            BookingConfirmationExecutor confirmationExecutor
    ) {
        this.bookingRepository = bookingRepository;
        this.holdRepository = holdRepository;
        this.inventoryRepository = inventoryRepository;
        this.holdService = holdService;
        this.idempotencyService = idempotencyService;
        this.confirmationExecutor = confirmationExecutor;
    }

    /**
     * G1 / G3 / G4 / G5: Confirms an active hold into a permanent booking idempotently.
     * Guaranteed to return the exact same booking on concurrent requests using the same key and payload.
     */
    public BookingResponse confirmHold(String holdIdentifier, String idempotencyKey, UserPrincipal principal) {
        if (!StringUtils.hasText(idempotencyKey)) {
            throw new IllegalArgumentException("Idempotency-Key header is required for hold confirmation");
        }

        String fingerprint = idempotencyService.computeFingerprint("CONFIRM_BOOKING", principal.getId(), holdIdentifier);

        // Pre-check for completed idempotency record
        var existingRecord = idempotencyService.getRecord(principal.getId(), "CONFIRM_BOOKING", idempotencyKey);
        if (existingRecord.isPresent()) {
            var record = existingRecord.get();
            if (!record.getRequestHash().equals(fingerprint)) {
                throw new IdempotencyConflictException(
                        "Idempotency key has already been used with different request parameters"
                );
            }
            if (record.getStatus() == IdempotencyStatus.COMPLETED) {
                log.info("Idempotent replay: returning cached booking for key {}", idempotencyKey);
                return idempotencyService.deserializePayload(record.getResponsePayload(), BookingResponse.class);
            }
        }

        try {
            return confirmationExecutor.executeConfirmation(holdIdentifier, idempotencyKey, fingerprint, principal);
        } catch (org.springframework.dao.DataIntegrityViolationException | com.eventflow.exception.ConcurrentHoldConfirmationException ex) {
            log.info("Concurrent collision detected during hold confirmation for key {}. Resolving committed state...", idempotencyKey);
            return resolveConcurrentConfirmation(principal.getId(), idempotencyKey, fingerprint, holdIdentifier, ex);
        }
    }

    private BookingResponse resolveConcurrentConfirmation(
            Long userId,
            String idempotencyKey,
            String fingerprint,
            String holdIdentifier,
            Exception originalException
    ) {
        // Poll briefly (up to 2500ms in 50ms intervals) to allow the winning transaction to commit
        long deadline = System.currentTimeMillis() + 2500;
        while (System.currentTimeMillis() < deadline) {
            var recordOpt = idempotencyService.getRecord(userId, "CONFIRM_BOOKING", idempotencyKey);
            if (recordOpt.isPresent()) {
                var record = recordOpt.get();
                if (!record.getRequestHash().equals(fingerprint)) {
                    throw new IdempotencyConflictException(
                            "Idempotency key has already been used with different request parameters"
                    );
                }
                if (record.getStatus() == IdempotencyStatus.COMPLETED) {
                    log.info("Concurrent resolution successful: returning committed booking for key {}", idempotencyKey);
                    return idempotencyService.deserializePayload(record.getResponsePayload(), BookingResponse.class);
                }
            }

            try {
                Thread.sleep(50);
            } catch (InterruptedException ie) {
                Thread.currentThread().interrupt();
                break;
            }
        }

        // Final check on idempotency record
        var finalRecordOpt = idempotencyService.getRecord(userId, "CONFIRM_BOOKING", idempotencyKey);
        if (finalRecordOpt.isPresent()) {
            var record = finalRecordOpt.get();
            if (!record.getRequestHash().equals(fingerprint)) {
                throw new IdempotencyConflictException(
                        "Idempotency key has already been used with different request parameters"
                );
            }
            if (record.getStatus() == IdempotencyStatus.COMPLETED) {
                return idempotencyService.deserializePayload(record.getResponsePayload(), BookingResponse.class);
            }
        }

        // Fallback: Check if the hold was confirmed and booking exists for this user
        try {
            Hold hold = findHoldByIdentifier(holdIdentifier);
            var bookingOpt = bookingRepository.findByHoldIdWithDetails(hold.getId());
            if (bookingOpt.isPresent() && bookingOpt.get().getUser().getId().equals(userId)) {
                log.info("Hold was confirmed and booking {} committed by user {}", bookingOpt.get().getId(), userId);
                return confirmationExecutor.mapToResponse(bookingOpt.get());
            }
        } catch (Exception ignored) {
            // If hold lookup fails, rethrow original exception below
        }

        if (originalException instanceof RuntimeException runtimeException) {
            throw runtimeException;
        }
        throw new IllegalStateException("Failed to resolve concurrent confirmation", originalException);
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> getMyBookings(UserPrincipal principal) {
        return bookingRepository.findByUserIdWithDetailsOrderByCreatedAtDesc(principal.getId()).stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public BookingResponse getBooking(String bookingIdentifier, UserPrincipal principal) {
        Booking booking = findBookingByIdentifier(bookingIdentifier);

        if (!booking.getUser().getId().equals(principal.getId())) {
            throw new UnauthorizedOperationException("You do not have permission to access this booking");
        }

        return mapToResponse(booking);
    }

    /**
     * G4 / G5: Cancels a confirmed booking and releases seats back to available inventory exactly once.
     */
    @Transactional
    public BookingResponse cancelBooking(String bookingIdentifier, UserPrincipal principal) {
        Booking booking = findBookingByIdentifier(bookingIdentifier);

        if (!booking.getUser().getId().equals(principal.getId())) {
            throw new UnauthorizedOperationException("You do not have permission to cancel this booking");
        }

        // Idempotent cancellation check: if already cancelled, return without releasing again
        if (booking.getStatus() == BookingStatus.CANCELLED) {
            return mapToResponse(booking);
        }

        if (booking.getStatus() != BookingStatus.CONFIRMED) {
            throw new IllegalStateException("Booking cannot be cancelled in status: " + booking.getStatus());
        }

        Instant now = Instant.now();

        int transitioned = bookingRepository.transitionStatusAtomic(
                booking.getId(),
                BookingStatus.CONFIRMED,
                BookingStatus.CANCELLED,
                now
        );

        if (transitioned == 1) {
            inventoryRepository.cancelBookingAtomic(
                    booking.getEvent().getId(),
                    booking.getQuantity(),
                    now
            );
            booking.setStatus(BookingStatus.CANCELLED);
            booking.setUpdatedAt(now);
            log.info("Booking cancelled: bookingRef={}, releasedQty={}",
                    booking.getBookingReference(), booking.getQuantity());
        }

        return mapToResponse(booking);
    }

    private Booking findBookingByIdentifier(String identifier) {
        try {
            Long numericId = Long.parseLong(identifier);
            return bookingRepository.findByIdWithDetails(numericId)
                    .orElseGet(() -> bookingRepository.findByBookingReferenceWithDetails(identifier)
                            .orElseThrow(() -> new ResourceNotFoundException("Booking", "id/reference", identifier)));
        } catch (NumberFormatException e) {
            return bookingRepository.findByBookingReferenceWithDetails(identifier)
                    .orElseThrow(() -> new ResourceNotFoundException("Booking", "reference", identifier));
        }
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

    private BookingResponse mapToResponse(Booking booking) {
        return BookingResponse.builder()
                .id(booking.getId())
                .bookingReference(booking.getBookingReference())
                .holdReference(booking.getHold().getHoldReference())
                .eventId(booking.getEvent().getId())
                .eventTitle(booking.getEvent().getTitle())
                .userId(booking.getUser().getId())
                .quantity(booking.getQuantity())
                .status(booking.getStatus())
                .createdAt(booking.getCreatedAt())
                .updatedAt(booking.getUpdatedAt())
                .build();
    }
}
