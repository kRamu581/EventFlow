package com.eventflow.dto.event;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class EventResponse {
    private Long id;
    private String title;
    private String description;
    private String venue;
    private Instant startTime;
    private Instant endTime;
    private OrganizerSummaryDto organizer;
    private int capacity;
    private int availableSeats;
    private int heldSeats;
    private int bookedSeats;
    private Instant createdAt;
}
