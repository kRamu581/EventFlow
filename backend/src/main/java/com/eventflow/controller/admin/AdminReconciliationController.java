package com.eventflow.controller.admin;

import com.eventflow.dto.reconciliation.EventReconciliationReport;
import com.eventflow.dto.reconciliation.ReconciliationSummaryReport;
import com.eventflow.security.UserPrincipal;
import com.eventflow.service.reconciliation.InventoryReconciliationService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/reconciliation")
@PreAuthorize("hasRole('ROLE_ORGANIZER')")
public class AdminReconciliationController {

    private final InventoryReconciliationService reconciliationService;

    @Autowired
    public AdminReconciliationController(InventoryReconciliationService reconciliationService) {
        this.reconciliationService = reconciliationService;
    }

    @GetMapping
    public ResponseEntity<ReconciliationSummaryReport> getSystemReconciliation() {
        return ResponseEntity.ok(reconciliationService.reconcileAllEvents());
    }

    @GetMapping("/events/{eventId}")
    public ResponseEntity<EventReconciliationReport> getEventReconciliation(@PathVariable Long eventId) {
        return ResponseEntity.ok(reconciliationService.reconcileEvent(eventId));
    }

    @PostMapping("/events/{eventId}/repair")
    public ResponseEntity<EventReconciliationReport> repairEventInventory(
            @PathVariable Long eventId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(reconciliationService.repairEventInventory(eventId, principal));
    }
}
