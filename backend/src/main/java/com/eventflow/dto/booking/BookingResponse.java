package com.eventflow.dto.booking;

import com.eventflow.enums.BookingStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BookingResponse {
    private Long id;
    private String bookingReference;
    private String holdReference;
    private Long eventId;
    private String eventTitle;
    private Long userId;
    private int quantity;
    private BookingStatus status;
    private Instant createdAt;
    private Instant updatedAt;
}
