package com.eventflow.exception;

public class IdempotencyConflictException extends EventFlowException {
    public IdempotencyConflictException(String message) {
        super(message);
    }
}
