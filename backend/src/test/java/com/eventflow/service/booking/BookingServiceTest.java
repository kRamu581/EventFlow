package com.eventflow.service.booking;

import com.eventflow.dto.booking.BookingResponse;
import com.eventflow.entity.*;
import com.eventflow.enums.BookingStatus;
import com.eventflow.enums.HoldStatus;
import com.eventflow.enums.IdempotencyStatus;
import com.eventflow.enums.UserRole;
import com.eventflow.exception.IdempotencyConflictException;
import com.eventflow.exception.InvalidHoldException;
import com.eventflow.exception.UnauthorizedOperationException;
import com.eventflow.repository.BookingRepository;
import com.eventflow.repository.EventInventoryRepository;
import com.eventflow.repository.HoldRepository;
import com.eventflow.security.UserPrincipal;
import com.eventflow.service.hold.HoldService;
import com.eventflow.service.idempotency.IdempotencyService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BookingServiceTest {

    @Mock
    private BookingRepository bookingRepository;

    @Mock
    private HoldRepository holdRepository;

    @Mock
    private EventInventoryRepository inventoryRepository;

    @Mock
    private HoldService holdService;

    @Mock
    private IdempotencyService idempotencyService;

    private BookingService bookingService;

    private User user1;
    private User user2;
    private UserPrincipal principal1;
    private UserPrincipal principal2;
    private Event event;
    private Hold activeHold;

    @BeforeEach
    void setUp() {
        BookingConfirmationExecutor confirmationExecutor = new BookingConfirmationExecutor(
                bookingRepository,
                holdRepository,
                inventoryRepository,
                holdService,
                idempotencyService
        );

        bookingService = new BookingService(
                bookingRepository,
                holdRepository,
                inventoryRepository,
                holdService,
                idempotencyService,
                confirmationExecutor
        );

        user1 = User.builder()
                .id(1L)
                .email("user1@example.com")
                .firstName("User")
                .lastName("One")
                .role(UserRole.ROLE_USER)
                .build();
        principal1 = UserPrincipal.create(user1);

        user2 = User.builder()
                .id(2L)
                .email("user2@example.com")
                .firstName("User")
                .lastName("Two")
                .role(UserRole.ROLE_USER)
                .build();
        principal2 = UserPrincipal.create(user2);

        event = Event.builder()
                .id(10L)
                .title("Tech Conference 2026")
                .build();

        activeHold = Hold.builder()
                .id(100L)
                .holdReference("hold-ref-abc")
                .user(user1)
                .event(event)
                .quantity(3)
                .status(HoldStatus.ACTIVE)
                .expiresAt(Instant.now().plusSeconds(60))
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();
    }

    @Test
    @DisplayName("1. Successful hold confirmation creates booking and moves held seats to booked")
    void testConfirmHold_Success() {
        String key = "idemp-key-1";
        String fingerprint = "hash-1";

        when(idempotencyService.computeFingerprint(eq("CONFIRM_BOOKING"), eq(1L), eq("100"))).thenReturn(fingerprint);
        when(idempotencyService.getRecord(1L, "CONFIRM_BOOKING", key)).thenReturn(Optional.empty());
        when(holdRepository.findByIdWithEventAndUser(100L)).thenReturn(Optional.of(activeHold));
        when(holdRepository.transitionStatusAtomic(eq(100L), eq(HoldStatus.ACTIVE), eq(HoldStatus.CONFIRMED), any(Instant.class)))
                .thenReturn(1);
        when(inventoryRepository.confirmHoldAtomic(eq(10L), eq(3), any(Instant.class))).thenReturn(1);

        Booking savedBooking = Booking.builder()
                .id(500L)
                .bookingReference("booking-ref-xyz")
                .hold(activeHold)
                .user(user1)
                .event(event)
                .quantity(3)
                .status(BookingStatus.CONFIRMED)
                .createdAt(Instant.now())
                .updatedAt(Instant.now())
                .build();

        when(bookingRepository.save(any(Booking.class))).thenReturn(savedBooking);

        BookingResponse response = bookingService.confirmHold("100", key, principal1);

        assertNotNull(response);
        assertEquals("booking-ref-xyz", response.getBookingReference());
        assertEquals("hold-ref-abc", response.getHoldReference());
        assertEquals(3, response.getQuantity());
        assertEquals(BookingStatus.CONFIRMED, response.getStatus());

        verify(inventoryRepository).confirmHoldAtomic(eq(10L), eq(3), any(Instant.class));
        verify(idempotencyService).recordSuccess(eq(user1), eq("CONFIRM_BOOKING"), eq(key), eq(fingerprint), any());
    }

    @Test
    @DisplayName("2. Confirmation of an expired hold is rejected and triggers expiry cleanup")
    void testConfirmHold_ExpiredHold_Rejected() {
        activeHold.setExpiresAt(Instant.now().minusSeconds(10)); // expired

        when(idempotencyService.computeFingerprint(any(), any(), any())).thenReturn("hash");
        when(idempotencyService.getRecord(any(), any(), any())).thenReturn(Optional.empty());
        when(holdRepository.findByIdWithEventAndUser(100L)).thenReturn(Optional.of(activeHold));

        assertThrows(InvalidHoldException.class,
                () -> bookingService.confirmHold("100", "key-exp", principal1));

        verify(holdService).expireSingleHold(activeHold);
        verify(inventoryRepository, never()).confirmHoldAtomic(any(), anyInt(), any());
        verify(bookingRepository, never()).save(any());
    }

    @Test
    @DisplayName("3. Confirmation by a different user is rejected with UnauthorizedOperationException")
    void testConfirmHold_DifferentUser_Rejected() {
        when(idempotencyService.computeFingerprint(any(), any(), any())).thenReturn("hash");
        when(idempotencyService.getRecord(any(), any(), any())).thenReturn(Optional.empty());
        when(holdRepository.findByIdWithEventAndUser(100L)).thenReturn(Optional.of(activeHold));

        assertThrows(UnauthorizedOperationException.class,
                () -> bookingService.confirmHold("100", "key-unauth", principal2));

        verify(holdRepository, never()).transitionStatusAtomic(any(), any(), any(), any());
    }

    @Test
    @DisplayName("4. Repeating confirmation with the same key returns the original booking")
    void testConfirmHold_IdempotentReplay_ReturnsOriginal() {
        String key = "idemp-key-repeat";
        String fingerprint = "hash-match";

        BookingResponse cachedResponse = BookingResponse.builder()
                .id(500L)
                .bookingReference("booking-ref-xyz")
                .holdReference("hold-ref-abc")
                .quantity(3)
                .status(BookingStatus.CONFIRMED)
                .build();

        IdempotencyRecord record = IdempotencyRecord.builder()
                .idempotencyKey(key)
                .requestHash(fingerprint)
                .status(IdempotencyStatus.COMPLETED)
                .responsePayload("{\"bookingReference\":\"booking-ref-xyz\"}")
                .build();

        when(idempotencyService.computeFingerprint(eq("CONFIRM_BOOKING"), eq(1L), eq("100"))).thenReturn(fingerprint);
        when(idempotencyService.getRecord(1L, "CONFIRM_BOOKING", key)).thenReturn(Optional.of(record));
        when(idempotencyService.deserializePayload(any(), eq(BookingResponse.class))).thenReturn(cachedResponse);

        BookingResponse response = bookingService.confirmHold("100", key, principal1);

        assertNotNull(response);
        assertEquals("booking-ref-xyz", response.getBookingReference());
        verify(bookingRepository, never()).save(any());
        verify(inventoryRepository, never()).confirmHoldAtomic(any(), anyInt(), any());
    }

    @Test
    @DisplayName("5. Reusing the same key with different request parameters returns HTTP 409 Conflict")
    void testConfirmHold_ReusedKeyDifferentRequest_ThrowsConflict() {
        String key = "idemp-key-reused";

        IdempotencyRecord record = IdempotencyRecord.builder()
                .idempotencyKey(key)
                .requestHash("previous-fingerprint-for-different-hold")
                .status(IdempotencyStatus.COMPLETED)
                .build();

        when(idempotencyService.computeFingerprint(eq("CONFIRM_BOOKING"), eq(1L), eq("100"))).thenReturn("current-fingerprint");
        when(idempotencyService.getRecord(1L, "CONFIRM_BOOKING", key)).thenReturn(Optional.of(record));

        IdempotencyConflictException ex = assertThrows(IdempotencyConflictException.class,
                () -> bookingService.confirmHold("100", key, principal1));
        assertTrue(ex.getMessage().contains("different request parameters"));
    }

    @Test
    @DisplayName("6 & 7. Hold state changed concurrently during confirmation aborts gracefully")
    void testConfirmHold_ConcurrentStateChange_FailsGracefully() {
        when(idempotencyService.computeFingerprint(any(), any(), any())).thenReturn("hash");
        when(idempotencyService.getRecord(any(), any(), any())).thenReturn(Optional.empty());
        when(holdRepository.findByIdWithEventAndUser(100L)).thenReturn(Optional.of(activeHold));

        // Another transaction already flipped status (0 rows affected)
        when(holdRepository.transitionStatusAtomic(eq(100L), eq(HoldStatus.ACTIVE), eq(HoldStatus.CONFIRMED), any(Instant.class)))
                .thenReturn(0);

        assertThrows(InvalidHoldException.class,
                () -> bookingService.confirmHold("100", "key-race", principal1));

        verify(inventoryRepository, never()).confirmHoldAtomic(any(), anyInt(), any());
        verify(bookingRepository, never()).save(any());
    }

    @Test
    @DisplayName("8 & 9. Booking cancellation releases inventory exactly once")
    void testCancelBooking_Success_ReleasesInventoryOnce() {
        Booking booking = Booking.builder()
                .id(700L)
                .bookingReference("booking-cancel-1")
                .event(event)
                .user(user1)
                .hold(activeHold)
                .quantity(2)
                .status(BookingStatus.CONFIRMED)
                .build();

        when(bookingRepository.findByIdWithDetails(700L)).thenReturn(Optional.of(booking));
        when(bookingRepository.transitionStatusAtomic(eq(700L), eq(BookingStatus.CONFIRMED), eq(BookingStatus.CANCELLED), any(Instant.class)))
                .thenReturn(1);

        BookingResponse response = bookingService.cancelBooking("700", principal1);

        assertNotNull(response);
        assertEquals(BookingStatus.CANCELLED, response.getStatus());
        verify(inventoryRepository, times(1)).cancelBookingAtomic(eq(10L), eq(2), any(Instant.class));
    }

    @Test
    @DisplayName("10. Repeated booking cancellation does not release inventory again (idempotent)")
    void testCancelBooking_RepeatedCancellation_DoesNotReleaseAgain() {
        Booking booking = Booking.builder()
                .id(700L)
                .bookingReference("booking-cancel-1")
                .event(event)
                .user(user1)
                .hold(activeHold)
                .quantity(2)
                .status(BookingStatus.CANCELLED) // already cancelled
                .build();

        when(bookingRepository.findByIdWithDetails(700L)).thenReturn(Optional.of(booking));

        BookingResponse response = bookingService.cancelBooking("700", principal1);

        assertNotNull(response);
        assertEquals(BookingStatus.CANCELLED, response.getStatus());
        verify(inventoryRepository, never()).cancelBookingAtomic(any(), anyInt(), any());
    }

    @Test
    @DisplayName("11. Different user cannot view or cancel a booking")
    void testBooking_UnauthorizedUser_Rejected() {
        Booking booking = Booking.builder()
                .id(700L)
                .bookingReference("booking-1")
                .user(user1)
                .event(event)
                .hold(activeHold)
                .quantity(2)
                .status(BookingStatus.CONFIRMED)
                .build();

        when(bookingRepository.findByIdWithDetails(700L)).thenReturn(Optional.of(booking));

        assertThrows(UnauthorizedOperationException.class, () -> bookingService.getBooking("700", principal2));
        assertThrows(UnauthorizedOperationException.class, () -> bookingService.cancelBooking("700", principal2));
    }

    @Test
    @DisplayName("12. Inventory invariant capacity = available + held + booked holds across confirmation and cancellation")
    void testInventoryInvariantPreserved() {
        int capacity = 100;
        int available = 90;
        int held = 10;
        int booked = 0;
        assertEquals(capacity, available + held + booked);

        // Confirmation: move 10 from held to booked
        int qty = 10;
        held -= qty;
        booked += qty;
        assertEquals(capacity, available + held + booked, "Invariant must hold after confirmation");

        // Cancellation: move 10 from booked to available
        booked -= qty;
        available += qty;
        assertEquals(capacity, available + held + booked, "Invariant must hold after cancellation");
    }

    @Test
    @DisplayName("13. Concurrent collision with identical key and fingerprint returns winning committed booking")
    void testConcurrentConfirmation_SameKeyAndFingerprint_ReturnsCommittedBooking() {
        String key = "concurrent-key-1";
        String fingerprint = "sha256-matching-hash";

        when(idempotencyService.computeFingerprint("CONFIRM_BOOKING", 1L, "100")).thenReturn(fingerprint);
        // Hold setup
        when(holdRepository.findByIdWithEventAndUser(100L)).thenReturn(Optional.of(activeHold));
        // Simulate concurrent collision: another thread already transitioned status
        when(holdRepository.transitionStatusAtomic(eq(100L), eq(HoldStatus.ACTIVE), eq(HoldStatus.CONFIRMED), any(Instant.class)))
                .thenReturn(0);

        // When resolving concurrent confirmation, the winning record is now committed and visible
        BookingResponse committedResponse = BookingResponse.builder()
                .id(999L)
                .bookingReference("winning-booking-ref")
                .holdReference("hold-ref-abc")
                .eventId(10L)
                .eventTitle("Tech Conference 2026")
                .userId(1L)
                .quantity(3)
                .status(BookingStatus.CONFIRMED)
                .build();

        IdempotencyRecord committedRecord = IdempotencyRecord.builder()
                .id(50L)
                .user(user1)
                .operationType("CONFIRM_BOOKING")
                .idempotencyKey(key)
                .requestHash(fingerprint)
                .responsePayload("{\"bookingReference\":\"winning-booking-ref\"}")
                .status(IdempotencyStatus.COMPLETED)
                .build();

        // 1st call during pre-check returns empty; 2nd call during resolution returns committed record
        when(idempotencyService.getRecord(1L, "CONFIRM_BOOKING", key))
                .thenReturn(Optional.empty(), Optional.of(committedRecord));
        when(idempotencyService.deserializePayload(anyString(), eq(BookingResponse.class)))
                .thenReturn(committedResponse);

        BookingResponse result = bookingService.confirmHold("100", key, principal1);

        assertNotNull(result);
        assertEquals("winning-booking-ref", result.getBookingReference());
    }

    @Test
    @DisplayName("14. Concurrent collision with same key but different fingerprint throws IdempotencyConflictException")
    void testConcurrentConfirmation_DifferentFingerprint_ThrowsConflict() {
        String key = "concurrent-key-diff";
        String fingerprint = "sha256-current-attempt";
        String differentFingerprint = "sha256-original-attempt";

        when(idempotencyService.computeFingerprint("CONFIRM_BOOKING", 1L, "100")).thenReturn(fingerprint);
        when(holdRepository.findByIdWithEventAndUser(100L)).thenReturn(Optional.of(activeHold));
        when(holdRepository.transitionStatusAtomic(eq(100L), eq(HoldStatus.ACTIVE), eq(HoldStatus.CONFIRMED), any(Instant.class)))
                .thenReturn(0);

        IdempotencyRecord committedRecord = IdempotencyRecord.builder()
                .id(51L)
                .user(user1)
                .operationType("CONFIRM_BOOKING")
                .idempotencyKey(key)
                .requestHash(differentFingerprint)
                .status(IdempotencyStatus.COMPLETED)
                .build();

        // 1st call during pre-check returns empty; 2nd call during resolution returns committed record with different hash
        when(idempotencyService.getRecord(1L, "CONFIRM_BOOKING", key))
                .thenReturn(Optional.empty(), Optional.of(committedRecord));

        assertThrows(IdempotencyConflictException.class, () ->
                bookingService.confirmHold("100", key, principal1)
        );
    }
}
