package com.eventflow.controller.hold;

import com.eventflow.dto.common.ApiResponse;
import com.eventflow.dto.hold.HoldResponse;
import com.eventflow.security.UserPrincipal;
import com.eventflow.service.hold.HoldService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/holds")
public class HoldController {

    private final HoldService holdService;

    @Autowired
    public HoldController(HoldService holdService) {
        this.holdService = holdService;
    }

    @GetMapping("/my")
    public ResponseEntity<ApiResponse<List<HoldResponse>>> getMyHolds(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        List<HoldResponse> holds = holdService.getMyHolds(principal);
        return ResponseEntity.ok(ApiResponse.success(holds, "User holds retrieved successfully"));
    }

    @GetMapping("/{holdId}")
    public ResponseEntity<ApiResponse<HoldResponse>> getHold(
            @PathVariable("holdId") String holdId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        HoldResponse hold = holdService.getHold(holdId, principal);
        return ResponseEntity.ok(ApiResponse.success(hold, "Hold details retrieved successfully"));
    }

    @DeleteMapping("/{holdId}")
    public ResponseEntity<ApiResponse<HoldResponse>> cancelHold(
            @PathVariable("holdId") String holdId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        HoldResponse hold = holdService.cancelHold(holdId, principal);
        return ResponseEntity.ok(ApiResponse.success(hold, "Hold cancelled successfully. Held seats have been released."));
    }
}
