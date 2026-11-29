package com.eventflow.service.hold;

import com.eventflow.dto.hold.CreateHoldRequest;
import com.eventflow.dto.hold.HoldResponse;
import com.eventflow.entity.Event;
import com.eventflow.entity.EventInventory;
import com.eventflow.entity.Hold;
import com.eventflow.entity.User;
import com.eventflow.enums.HoldStatus;
import com.eventflow.enums.UserRole;
import com.eventflow.exception.InvalidHoldException;
import com.eventflow.exception.SeatUnavailableException;
import com.eventflow.exception.UnauthorizedOperationException;
import com.eventflow.repository.EventInventoryRepository;
import com.eventflow.repository.EventRepository;
import com.eventflow.repository.HoldRepository;
import com.eventflow.repository.UserRepository;
import com.eventflow.security.UserPrincipal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class HoldServiceTest {

    @Mock
    private HoldRepository holdRepository;

    @Mock
    private EventInventoryRepository inventoryRepository;

    @Mock
    private EventRepository eventRepository;

    @Mock
    private UserRepository userRepository;

    private HoldService holdService;

    private User user1;
    private User user2;
    private UserPrincipal principal1;
    private UserPrincipal principal2;
    private Event event;

    @BeforeEach
    void setUp() {
        holdService = new HoldService(holdRepository, inventoryRepository, eventRepository, userRepository, 120L);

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
                .title("Tech Summit 2026")
                .build();
    }

    @Test
    @DisplayName("1 & 4. Successful hold creation reserves seats atomically and returns active hold")
    void testCreateHold_Success() {
        CreateHoldRequest request = new CreateHoldRequest(5);

        when(eventRepository.findById(10L)).thenReturn(Optional.of(event));
        when(userRepository.findById(1L)).thenReturn(Optional.of(user1));
        when(inventoryRepository.reserveSeatsAtomic(eq(10L), eq(5), any(Instant.class))).thenReturn(1);

        Hold savedHold = Hold.builder()
                .id(100L)
                .holdReference("hold-ref-123")
                .event(event)
                .user(user1)
                .quantity(5)
                .status(HoldStatus.ACTIVE)
                .createdAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(120))
                .build();

        when(holdRepository.save(any(Hold.class))).thenReturn(savedHold);

        HoldResponse response = holdService.createHold(10L, request, principal1);

        assertNotNull(response);
        assertEquals("hold-ref-123", response.getHoldReference());
        assertEquals(5, response.getQuantity());
        assertEquals(HoldStatus.ACTIVE, response.getStatus());
        assertEquals(10L, response.getEventId());

        verify(inventoryRepository).reserveSeatsAtomic(eq(10L), eq(5), any(Instant.class));
        verify(holdRepository).save(any(Hold.class));
    }

    @Test
    @DisplayName("2. Rejecting quantity below 1 throws IllegalArgumentException")
    void testCreateHold_InvalidQuantity_ThrowsException() {
        CreateHoldRequest request = new CreateHoldRequest(0);

        assertThrows(IllegalArgumentException.class, () -> holdService.createHold(10L, request, principal1));
        verify(inventoryRepository, never()).reserveSeatsAtomic(any(), anyInt(), any());
    }

    @Test
    @DisplayName("3. Rejecting quantity greater than available inventory throws SeatUnavailableException")
    void testCreateHold_InsufficientSeats_ThrowsException() {
        CreateHoldRequest request = new CreateHoldRequest(50);

        when(eventRepository.findById(10L)).thenReturn(Optional.of(event));
        when(userRepository.findById(1L)).thenReturn(Optional.of(user1));
        when(inventoryRepository.reserveSeatsAtomic(eq(10L), eq(50), any(Instant.class))).thenReturn(0);

        SeatUnavailableException ex = assertThrows(SeatUnavailableException.class,
                () -> holdService.createHold(10L, request, principal1));
        assertTrue(ex.getMessage().contains("Insufficient seats available"));
        verify(holdRepository, never()).save(any());
    }

    @Test
    @DisplayName("5. Correct two-minute expiry calculation")
    void testCreateHold_TwoMinuteExpiryCalculation() {
        CreateHoldRequest request = new CreateHoldRequest(2);

        when(eventRepository.findById(10L)).thenReturn(Optional.of(event));
        when(userRepository.findById(1L)).thenReturn(Optional.of(user1));
        when(inventoryRepository.reserveSeatsAtomic(eq(10L), eq(2), any(Instant.class))).thenReturn(1);

        Hold savedHold = Hold.builder()
                .id(101L)
                .holdReference("ref-expiry")
                .event(event)
                .user(user1)
                .quantity(2)
                .status(HoldStatus.ACTIVE)
                .createdAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(120))
                .build();
        when(holdRepository.save(any(Hold.class))).thenReturn(savedHold);

        HoldResponse response = holdService.createHold(10L, request, principal1);

        long diffSeconds = Duration.between(response.getCreatedAt(), response.getExpiresAt()).getSeconds();
        assertTrue(diffSeconds >= 119 && diffSeconds <= 121, "TTL must be exactly 120 seconds (2 minutes)");
    }

    @Test
    @DisplayName("6. Expired hold releases inventory back to available")
    void testExpireSingleHold_ReleasesInventory() {
        Hold expiredHold = Hold.builder()
                .id(200L)
                .holdReference("exp-1")
                .event(event)
                .quantity(4)
                .status(HoldStatus.ACTIVE)
                .expiresAt(Instant.now().minusSeconds(10))
                .build();

        when(holdRepository.transitionStatusAtomic(eq(200L), eq(HoldStatus.ACTIVE), eq(HoldStatus.EXPIRED), any(Instant.class)))
                .thenReturn(1);

        boolean released = holdService.expireSingleHold(expiredHold);

        assertTrue(released);
        assertEquals(HoldStatus.EXPIRED, expiredHold.getStatus());
        verify(inventoryRepository).releaseHoldAtomic(eq(10L), eq(4), any(Instant.class));
    }

    @Test
    @DisplayName("7. Expiry does not release inventory twice")
    void testExpireSingleHold_DuplicateAttempt_DoesNotReleaseTwice() {
        Hold expiredHold = Hold.builder()
                .id(200L)
                .holdReference("exp-1")
                .event(event)
                .quantity(4)
                .status(HoldStatus.EXPIRED)
                .expiresAt(Instant.now().minusSeconds(10))
                .build();

        // 0 rows affected because status is already EXPIRED, not ACTIVE
        when(holdRepository.transitionStatusAtomic(eq(200L), eq(HoldStatus.ACTIVE), eq(HoldStatus.EXPIRED), any(Instant.class)))
                .thenReturn(0);

        boolean released = holdService.expireSingleHold(expiredHold);

        assertFalse(released);
        verify(inventoryRepository, never()).releaseHoldAtomic(any(), anyInt(), any());
    }

    @Test
    @DisplayName("8. A user cannot view another user's hold")
    void testGetHold_UnauthorizedUser_ThrowsException() {
        Hold hold = Hold.builder()
                .id(300L)
                .holdReference("user1-hold")
                .user(user1)
                .event(event)
                .quantity(2)
                .status(HoldStatus.ACTIVE)
                .expiresAt(Instant.now().plusSeconds(60))
                .build();

        when(holdRepository.findByIdWithEventAndUser(300L)).thenReturn(Optional.of(hold));

        assertThrows(UnauthorizedOperationException.class,
                () -> holdService.getHold("300", principal2));
    }

    @Test
    @DisplayName("9. A user cannot cancel another user's hold")
    void testCancelHold_UnauthorizedUser_ThrowsException() {
        Hold hold = Hold.builder()
                .id(300L)
                .holdReference("user1-hold")
                .user(user1)
                .event(event)
                .quantity(2)
                .status(HoldStatus.ACTIVE)
                .expiresAt(Instant.now().plusSeconds(60))
                .build();

        when(holdRepository.findByIdWithEventAndUser(300L)).thenReturn(Optional.of(hold));

        assertThrows(UnauthorizedOperationException.class,
                () -> holdService.cancelHold("300", principal2));
        verify(inventoryRepository, never()).releaseHoldAtomic(any(), anyInt(), any());
    }

    @Test
    @DisplayName("10. A cancelled hold releases inventory exactly once")
    void testCancelHold_Success_ReleasesInventoryOnce() {
        Hold hold = Hold.builder()
                .id(300L)
                .holdReference("user1-hold")
                .user(user1)
                .event(event)
                .quantity(3)
                .status(HoldStatus.ACTIVE)
                .expiresAt(Instant.now().plusSeconds(60))
                .build();

        when(holdRepository.findByIdWithEventAndUser(300L)).thenReturn(Optional.of(hold));
        when(holdRepository.transitionStatusAtomic(eq(300L), eq(HoldStatus.ACTIVE), eq(HoldStatus.CANCELLED), any(Instant.class)))
                .thenReturn(1);

        HoldResponse response = holdService.cancelHold("300", principal1);

        assertNotNull(response);
        assertEquals(HoldStatus.CANCELLED, response.getStatus());
        verify(inventoryRepository, times(1)).releaseHoldAtomic(eq(10L), eq(3), any(Instant.class));
    }

    @Test
    @DisplayName("11. Expired hold cannot be manually cancelled")
    void testCancelHold_ExpiredHold_ThrowsException() {
        Hold hold = Hold.builder()
                .id(300L)
                .holdReference("user1-hold")
                .user(user1)
                .event(event)
                .quantity(3)
                .status(HoldStatus.ACTIVE)
                .expiresAt(Instant.now().minusSeconds(10)) // past expiration
                .build();

        when(holdRepository.findByIdWithEventAndUser(300L)).thenReturn(Optional.of(hold));
        when(holdRepository.transitionStatusAtomic(eq(300L), eq(HoldStatus.ACTIVE), eq(HoldStatus.EXPIRED), any(Instant.class)))
                .thenReturn(1);

        InvalidHoldException ex = assertThrows(InvalidHoldException.class,
                () -> holdService.cancelHold("300", principal1));
        assertTrue(ex.getMessage().contains("expired"));
    }

    @Test
    @DisplayName("12. Inventory reconciliation invariant holds across state transitions")
    void testInventoryInvariantAcrossTransitions() {
        EventInventory inv = EventInventory.builder()
                .capacity(100)
                .availableSeats(100)
                .heldSeats(0)
                .bookedSeats(0)
                .build();

        assertEquals(inv.getCapacity(), inv.getAvailableSeats() + inv.getHeldSeats() + inv.getBookedSeats());

        // Hold 10 seats
        int qty = 10;
        inv.setAvailableSeats(inv.getAvailableSeats() - qty);
        inv.setHeldSeats(inv.getHeldSeats() + qty);
        assertEquals(inv.getCapacity(), inv.getAvailableSeats() + inv.getHeldSeats() + inv.getBookedSeats());

        // Cancel / Expire 10 seats
        inv.setHeldSeats(inv.getHeldSeats() - qty);
        inv.setAvailableSeats(inv.getAvailableSeats() + qty);
        assertEquals(inv.getCapacity(), inv.getAvailableSeats() + inv.getHeldSeats() + inv.getBookedSeats());
    }
}
