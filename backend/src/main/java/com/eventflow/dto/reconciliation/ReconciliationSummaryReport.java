package com.eventflow.dto.reconciliation;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ReconciliationSummaryReport {
    private Instant auditTimestamp;
    private int totalEventsChecked;
    private int consistentEventsCount;
    private int discrepancyEventsCount;
    private List<EventReconciliationReport> reports;
}
