package com.eventflow.dto.reconciliation;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EventReconciliationReport {
    private Long eventId;
    private String eventTitle;
    private int capacity;

    // Stored counters from event_inventory
    private int storedAvailable;
    private int storedHeld;
    private int storedBooked;

    // Calculated counts from actual records
    private int calculatedAvailable;
    private int calculatedHeld;
    private int calculatedBooked;

    // Consistency flag and diagnostic status
    private boolean isConsistent;
    private boolean invariantSatisfied; // capacity == available + held + booked
    private String statusMessage;
}
