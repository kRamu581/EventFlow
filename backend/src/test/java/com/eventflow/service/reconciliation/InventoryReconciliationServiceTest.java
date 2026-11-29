package com.eventflow.service.reconciliation;

import com.eventflow.dto.reconciliation.EventReconciliationReport;
import com.eventflow.dto.reconciliation.ReconciliationSummaryReport;
import com.eventflow.entity.Event;
import com.eventflow.entity.EventInventory;
import com.eventflow.entity.User;
import com.eventflow.enums.UserRole;
import com.eventflow.exception.UnauthorizedOperationException;
import com.eventflow.repository.BookingRepository;
import com.eventflow.repository.EventInventoryRepository;
import com.eventflow.repository.EventRepository;
import com.eventflow.repository.HoldRepository;
import com.eventflow.security.UserPrincipal;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class InventoryReconciliationServiceTest {

    @Mock
    private EventRepository eventRepository;

    @Mock
    private EventInventoryRepository inventoryRepository;

    @Mock
    private HoldRepository holdRepository;

    @Mock
    private BookingRepository bookingRepository;

    private InventoryReconciliationService service;

    private User organizer;
    private UserPrincipal organizerPrincipal;
    private UserPrincipal wrongPrincipal;
    private Event event;
    private EventInventory inventory;

    @BeforeEach
    void setUp() {
        service = new InventoryReconciliationService(
                eventRepository,
                inventoryRepository,
                holdRepository,
                bookingRepository
        );

        organizer = User.builder()
                .id(1L)
                .email("org@test.com")
                .firstName("Alice")
                .lastName("Organizer")
                .role(UserRole.ROLE_ORGANIZER)
                .build();

        organizerPrincipal = UserPrincipal.create(organizer);

        User regularUser = User.builder()
                .id(2L)
                .email("user@test.com")
                .firstName("Bob")
                .lastName("User")
                .role(UserRole.ROLE_USER)
                .build();
        wrongPrincipal = UserPrincipal.create(regularUser);

        inventory = EventInventory.builder()
                .eventId(100L)
                .capacity(100)
                .availableSeats(70)
                .heldSeats(10)
                .bookedSeats(20)
                .version(1L)
                .build();

        event = Event.builder()
                .id(100L)
                .title("Tech Conference 2026")
                .organizer(organizer)
                .inventory(inventory)
                .build();
    }

    @Test
    @DisplayName("1. Consistent inventory report when stored counters match actual records")
    void testReconcileEvent_Consistent() {
        when(eventRepository.findById(100L)).thenReturn(Optional.of(event));
        when(holdRepository.sumActiveHeldSeats(eq(100L), any(Instant.class))).thenReturn(10);
        when(bookingRepository.sumConfirmedBookedSeats(100L)).thenReturn(20);

        EventReconciliationReport report = service.reconcileEvent(100L);

        assertNotNull(report);
        assertTrue(report.isConsistent());
        assertTrue(report.isInvariantSatisfied());
        assertEquals(70, report.getStoredAvailable());
        assertEquals(70, report.getCalculatedAvailable());
        assertEquals(10, report.getCalculatedHeld());
        assertEquals(20, report.getCalculatedBooked());
        assertTrue(report.getStatusMessage().contains("INVENTORY CONSISTENT"));
    }

    @Test
    @DisplayName("2. Discrepancy detected when stored counters differ from record sums")
    void testReconcileEvent_DiscrepancyDetected() {
        // Stored: avail=70, held=10, booked=20 (total=100)
        // Calculated records: held=15, booked=20 -> expected available = 100 - 15 - 20 = 65
        when(eventRepository.findById(100L)).thenReturn(Optional.of(event));
        when(holdRepository.sumActiveHeldSeats(eq(100L), any(Instant.class))).thenReturn(15);
        when(bookingRepository.sumConfirmedBookedSeats(100L)).thenReturn(20);

        EventReconciliationReport report = service.reconcileEvent(100L);

        assertNotNull(report);
        assertFalse(report.isConsistent());
        assertEquals(70, report.getStoredAvailable());
        assertEquals(65, report.getCalculatedAvailable());
        assertTrue(report.getStatusMessage().contains("DISCREPANCY DETECTED"));
    }

    @Test
    @DisplayName("3. System summary scans all events and aggregates discrepancy counts")
    void testReconcileAllEvents() {
        when(eventRepository.findAll()).thenReturn(List.of(event));
        when(eventRepository.findById(100L)).thenReturn(Optional.of(event));
        when(holdRepository.sumActiveHeldSeats(eq(100L), any(Instant.class))).thenReturn(10);
        when(bookingRepository.sumConfirmedBookedSeats(100L)).thenReturn(20);

        ReconciliationSummaryReport summary = service.reconcileAllEvents();

        assertNotNull(summary);
        assertEquals(1, summary.getTotalEventsChecked());
        assertEquals(1, summary.getConsistentEventsCount());
        assertEquals(0, summary.getDiscrepancyEventsCount());
    }

    @Test
    @DisplayName("4. Repair aligns stored counters to calculated records with lock and ownership check")
    void testRepairEventInventory_Success() {
        when(eventRepository.findById(100L)).thenReturn(Optional.of(event));
        when(inventoryRepository.findByEventIdWithLock(100L)).thenReturn(Optional.of(inventory));
        // Actual records show: held=15, booked=25 -> expected available = 60
        when(holdRepository.sumActiveHeldSeats(eq(100L), any(Instant.class))).thenReturn(15);
        when(bookingRepository.sumConfirmedBookedSeats(100L)).thenReturn(25);

        EventReconciliationReport result = service.repairEventInventory(100L, organizerPrincipal);

        assertNotNull(result);
        assertEquals(60, inventory.getAvailableSeats());
        assertEquals(15, inventory.getHeldSeats());
        assertEquals(25, inventory.getBookedSeats());
        verify(inventoryRepository).save(inventory);
    }

    @Test
    @DisplayName("5. Repair rejected if user is not the event organizer")
    void testRepairEventInventory_WrongUser_ThrowsAccessDenied() {
        when(eventRepository.findById(100L)).thenReturn(Optional.of(event));

        assertThrows(UnauthorizedOperationException.class, () ->
                service.repairEventInventory(100L, wrongPrincipal)
        );
        verify(inventoryRepository, never()).findByEventIdWithLock(any());
    }

    @Test
    @DisplayName("6. Regression Test: Expired ACTIVE holds are atomically transitioned to EXPIRED during repair to prevent subsequent double release by expiry worker")
    void testRepairEventInventory_ExpiredHoldScenario_PreventsDoubleRelease() {
        when(eventRepository.findById(100L)).thenReturn(Optional.of(event));
        when(inventoryRepository.findByEventIdWithLock(100L)).thenReturn(Optional.of(inventory));

        // When transitionEventExpiredHoldsAtomic is called, it transitions 2 overdue holds
        when(holdRepository.transitionEventExpiredHoldsAtomic(
                eq(100L),
                eq(com.eventflow.enums.HoldStatus.ACTIVE),
                eq(com.eventflow.enums.HoldStatus.EXPIRED),
                any(Instant.class),
                any(Instant.class)
        )).thenReturn(2);

        // After transitioning expired holds, active holds sum only unexpired holds (10 seats) and 30 booked seats
        when(holdRepository.sumActiveHeldSeats(eq(100L), any(Instant.class))).thenReturn(10);
        when(bookingRepository.sumConfirmedBookedSeats(100L)).thenReturn(30);

        EventReconciliationReport result = service.repairEventInventory(100L, organizerPrincipal);

        assertNotNull(result);
        // Verify transitionEventExpiredHoldsAtomic was called before saving inventory
        verify(holdRepository).transitionEventExpiredHoldsAtomic(
                eq(100L),
                eq(com.eventflow.enums.HoldStatus.ACTIVE),
                eq(com.eventflow.enums.HoldStatus.EXPIRED),
                any(Instant.class),
                any(Instant.class)
        );

        // Capacity 100 = 60 available + 10 active held + 30 booked
        assertEquals(60, inventory.getAvailableSeats());
        assertEquals(10, inventory.getHeldSeats());
        assertEquals(30, inventory.getBookedSeats());
        verify(inventoryRepository).save(inventory);
    }
}
