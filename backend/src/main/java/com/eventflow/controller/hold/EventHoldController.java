package com.eventflow.controller.hold;

import com.eventflow.dto.common.ApiResponse;
import com.eventflow.dto.hold.CreateHoldRequest;
import com.eventflow.dto.hold.HoldResponse;
import com.eventflow.security.UserPrincipal;
import com.eventflow.service.hold.HoldService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/events/{eventId}/holds")
public class EventHoldController {

    private final HoldService holdService;

    @Autowired
    public EventHoldController(HoldService holdService) {
        this.holdService = holdService;
    }

    @PostMapping
    public ResponseEntity<ApiResponse<HoldResponse>> createHold(
            @PathVariable("eventId") Long eventId,
            @Valid @RequestBody CreateHoldRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        HoldResponse response = holdService.createHold(eventId, request, principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(response, "Seats held successfully. Complete booking within 2 minutes."));
    }
}
