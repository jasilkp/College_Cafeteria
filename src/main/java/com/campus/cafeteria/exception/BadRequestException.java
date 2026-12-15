package com.campus.cafeteria.exception;

/**
 * Thrown when the client sends an invalid or malformed request.
 * Maps to HTTP 400 Bad Request.
 */
public class BadRequestException extends RuntimeException {

    public BadRequestException(String message) {
        super(message);
    }
}
