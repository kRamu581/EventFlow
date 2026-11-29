package com.eventflow.dto.hold;

import com.eventflow.enums.HoldStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class HoldResponse {
    private Long id;
    private String holdReference;
    private Long eventId;
    private String eventTitle;
    private Long userId;
    private int quantity;
    private HoldStatus status;
    private Instant createdAt;
    private Instant expiresAt;
    private long remainingSeconds;
}
