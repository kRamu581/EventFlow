package com.eventflow.controller.hold;

import com.eventflow.dto.booking.BookingResponse;
import com.eventflow.dto.common.ApiResponse;
import com.eventflow.security.UserPrincipal;
import com.eventflow.service.booking.BookingService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/holds/{holdId}/confirm")
public class HoldConfirmationController {

    private final BookingService bookingService;

    @Autowired
    public HoldConfirmationController(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    @PostMapping
    public ResponseEntity<ApiResponse<BookingResponse>> confirmHold(
            @PathVariable("holdId") String holdId,
            @RequestHeader(value = "Idempotency-Key") String idempotencyKey,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        BookingResponse booking = bookingService.confirmHold(holdId, idempotencyKey, principal);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(booking, "Hold confirmed successfully into a booking"));
    }
}
