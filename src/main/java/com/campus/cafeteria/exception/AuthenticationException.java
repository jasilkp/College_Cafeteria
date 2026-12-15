package com.campus.cafeteria.exception;

/**
 * Thrown when a user attempts to register with an email that already exists,
 * or when authentication credentials are invalid.
 */
public class AuthenticationException extends RuntimeException {

    public AuthenticationException(String message) {
        super(message);
    }
}

