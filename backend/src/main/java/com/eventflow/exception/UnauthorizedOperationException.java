package com.eventflow.exception;

public class UnauthorizedOperationException extends EventFlowException {
    public UnauthorizedOperationException(String message) {
        super(message);
    }
}
