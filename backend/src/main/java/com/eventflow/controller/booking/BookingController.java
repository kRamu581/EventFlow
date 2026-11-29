package com.eventflow.controller.booking;

import com.eventflow.dto.booking.BookingResponse;
import com.eventflow.dto.common.ApiResponse;
import com.eventflow.security.UserPrincipal;
import com.eventflow.service.booking.BookingService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/bookings")
public class BookingController {

    private final BookingService bookingService;

    @Autowired
    public BookingController(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    @GetMapping("/my")
    public ResponseEntity<ApiResponse<List<BookingResponse>>> getMyBookings(
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        List<BookingResponse> bookings = bookingService.getMyBookings(principal);
        return ResponseEntity.ok(ApiResponse.success(bookings, "User bookings retrieved successfully"));
    }

    @GetMapping("/{bookingId}")
    public ResponseEntity<ApiResponse<BookingResponse>> getBooking(
            @PathVariable("bookingId") String bookingId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        BookingResponse booking = bookingService.getBooking(bookingId, principal);
        return ResponseEntity.ok(ApiResponse.success(booking, "Booking details retrieved successfully"));
    }

    @DeleteMapping("/{bookingId}")
    public ResponseEntity<ApiResponse<BookingResponse>> cancelBooking(
            @PathVariable("bookingId") String bookingId,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        BookingResponse booking = bookingService.cancelBooking(bookingId, principal);
        return ResponseEntity.ok(ApiResponse.success(booking, "Booking cancelled successfully. Reserved seats released."));
    }
}
