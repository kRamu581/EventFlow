package com.eventflow.service.reconciliation;

import com.eventflow.dto.reconciliation.EventReconciliationReport;
import com.eventflow.dto.reconciliation.ReconciliationSummaryReport;
import com.eventflow.entity.Event;
import com.eventflow.entity.EventInventory;
import com.eventflow.exception.ResourceNotFoundException;
import com.eventflow.exception.UnauthorizedOperationException;
import com.eventflow.repository.BookingRepository;
import com.eventflow.repository.EventInventoryRepository;
import com.eventflow.repository.EventRepository;
import com.eventflow.repository.HoldRepository;
import com.eventflow.security.UserPrincipal;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Slf4j
@Service
public class InventoryReconciliationService {

    private final EventRepository eventRepository;
    private final EventInventoryRepository inventoryRepository;
    private final HoldRepository holdRepository;
    private final BookingRepository bookingRepository;

    @Autowired
    public InventoryReconciliationService(
            EventRepository eventRepository,
            EventInventoryRepository inventoryRepository,
            HoldRepository holdRepository,
            BookingRepository bookingRepository
    ) {
        this.eventRepository = eventRepository;
        this.inventoryRepository = inventoryRepository;
        this.holdRepository = holdRepository;
        this.bookingRepository = bookingRepository;
    }

    /**
     * Read-only diagnostic comparison of stored counters against actual physical records.
     * Does NOT mutate any inventory.
     */
    @Transactional(readOnly = true)
    public EventReconciliationReport reconcileEvent(Long eventId) {
        Event event = eventRepository.findById(eventId)
                .orElseThrow(() -> new ResourceNotFoundException("Event", "id", eventId));

        EventInventory inv = event.getInventory();
        Instant now = Instant.now();

        // 1. Calculate actual active, unexpired held seats
        int calculatedHeld = holdRepository.sumActiveHeldSeats(eventId, now);

        // 2. Calculate actual confirmed booked seats
        int calculatedBooked = bookingRepository.sumConfirmedBookedSeats(eventId);

        // 3. Expected available seats = capacity - active holds - confirmed bookings
        int calculatedAvailable = inv.getCapacity() - calculatedHeld - calculatedBooked;

        // Invariant check on stored counters: capacity == available + held + booked
        boolean invariantSatisfied = inv.getCapacity() == (inv.getAvailableSeats() + inv.getHeldSeats() + inv.getBookedSeats());

        // Exact match check between stored counters and record sums
        boolean isConsistent = (inv.getAvailableSeats() == calculatedAvailable)
                && (inv.getHeldSeats() == calculatedHeld)
                && (inv.getBookedSeats() == calculatedBooked)
                && invariantSatisfied;

        String statusMessage;
        if (isConsistent) {
            statusMessage = "INVENTORY CONSISTENT: Stored counters perfectly match record aggregations.";
        } else {
            statusMessage = String.format(
                    "DISCREPANCY DETECTED: Stored=[Avail:%d, Held:%d, Booked:%d], Calculated=[Avail:%d, Held:%d, Booked:%d], Invariant=%b",
                    inv.getAvailableSeats(), inv.getHeldSeats(), inv.getBookedSeats(),
                    calculatedAvailable, calculatedHeld, calculatedBooked, invariantSatisfied
            );
            log.warn("Reconciliation discrepancy for event #{}: {}", eventId, statusMessage);
        }

        return EventReconciliationReport.builder()
                .eventId(eventId)
                .eventTitle(event.getTitle())
                .capacity(inv.getCapacity())
                .storedAvailable(inv.getAvailableSeats())
                .storedHeld(inv.getHeldSeats())
                .storedBooked(inv.getBookedSeats())
                .calculatedAvailable(calculatedAvailable)
                .calculatedHeld(calculatedHeld)
                .calculatedBooked(calculatedBooked)
                .isConsistent(isConsistent)
                .invariantSatisfied(invariantSatisfied)
                .statusMessage(statusMessage)
                .build();
    }

    /**
     * Scans all events in the system and compiles a complete diagnostic audit report.
     */
    @Transactional(readOnly = true)
    public ReconciliationSummaryReport reconcileAllEvents() {
        List<Event> allEvents = eventRepository.findAll();
        List<EventReconciliationReport> reports = new ArrayList<>();
        int consistentCount = 0;
        int discrepancyCount = 0;

        for (Event event : allEvents) {
            EventReconciliationReport report = reconcileEvent(event.getId());
            reports.add(report);
            if (report.isConsistent()) {
                consistentCount++;
            } else {
                discrepancyCount++;
            }
        }

        return ReconciliationSummaryReport.builder()
                .auditTimestamp(Instant.now())
                .totalEventsChecked(allEvents.size())
                .consistentEventsCount(consistentCount)
                .discrepancyEventsCount(discrepancyCount)
                .reports(reports)
                .build();
    }

    /**
     * Separately authorized, transactional, auditable inventory repair.
     * Safely aligns stored counters with committed records under pessimistic database lock.
     */
    @Transactional
    public EventReconciliationReport repairEventInventory(Long eventId, UserPrincipal principal) {
        Event event = eventRepository.findById(eventId)
                .orElseThrow(() -> new ResourceNotFoundException("Event", "id", eventId));

        // Strict authorization: Only the organizer of the event can authorize repair
        if (!event.getOrganizer().getId().equals(principal.getId())) {
            throw new UnauthorizedOperationException("Only the event owner is authorized to repair event inventory");
        }

        EventInventory inv = inventoryRepository.findByEventIdWithLock(eventId)
                .orElseThrow(() -> new ResourceNotFoundException("EventInventory", "eventId", eventId));

        Instant now = Instant.now();

        // Task 1: Atomically transition any expired ACTIVE holds to EXPIRED before recalculating.
        // This ensures the background HoldExpirationWorker will not subsequently double-release seats.
        int expiredCleaned = holdRepository.transitionEventExpiredHoldsAtomic(
                eventId,
                com.eventflow.enums.HoldStatus.ACTIVE,
                com.eventflow.enums.HoldStatus.EXPIRED,
                now,
                now
        );
        if (expiredCleaned > 0) {
            log.info("Repair safely transitioned {} overdue active hold(s) to EXPIRED for event #{}", expiredCleaned, eventId);
        }

        int calculatedHeld = holdRepository.sumActiveHeldSeats(eventId, now);
        int calculatedBooked = bookingRepository.sumConfirmedBookedSeats(eventId);
        int calculatedAvailable = inv.getCapacity() - calculatedHeld - calculatedBooked;

        log.info("Audited repair initiated for event #{} by user #{}. Before: [Avail:%d, Held:%d, Booked:%d], Target: [Avail:%d, Held:%d, Booked:%d]",
                eventId, principal.getId(), inv.getAvailableSeats(), inv.getHeldSeats(), inv.getBookedSeats(),
                calculatedAvailable, calculatedHeld, calculatedBooked);

        inv.setAvailableSeats(calculatedAvailable);
        inv.setHeldSeats(calculatedHeld);
        inv.setBookedSeats(calculatedBooked);
        inv.setUpdatedAt(now);

        inventoryRepository.save(inv);

        return reconcileEvent(eventId);
    }
}
