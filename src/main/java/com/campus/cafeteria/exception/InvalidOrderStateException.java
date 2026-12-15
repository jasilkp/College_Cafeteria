package com.campus.cafeteria.exception;

/**
 * Thrown when an invalid order status transition is attempted
 * (e.g., cancelling an order that is already READY).
 */
public class InvalidOrderStateException extends RuntimeException {

    public InvalidOrderStateException(String message) {
        super(message);
    }
}

