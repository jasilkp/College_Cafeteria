package com.campus.cafeteria.exception;

/**
 * Thrown when the requested quantity exceeds available inventory for a menu item.
 * Maps to HTTP 409 Conflict.
 */
public class InsufficientInventoryException extends RuntimeException {

    public InsufficientInventoryException(String message) {
        super(message);
    }

    public InsufficientInventoryException(String itemName, int requested, int available) {
        super(String.format("Insufficient inventory for '%s': requested %d, available %d",
                itemName, requested, available));
    }
}
