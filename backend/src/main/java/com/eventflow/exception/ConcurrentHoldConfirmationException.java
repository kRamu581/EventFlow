package com.eventflow.exception;

public class ConcurrentHoldConfirmationException extends InvalidHoldException {

    private final Long holdId;

    public ConcurrentHoldConfirmationException(Long holdId, String message) {
        super(message);
        this.holdId = holdId;
    }

    public Long getHoldId() {
        return holdId;
    }
}
