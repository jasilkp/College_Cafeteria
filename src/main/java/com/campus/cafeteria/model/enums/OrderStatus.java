package com.campus.cafeteria.model.enums;

/**
 * Represents the lifecycle status of an order.
 * Orders progress through: PLACED → CONFIRMED → PREPARING → READY → PICKED_UP.
 * An order can be CANCELLED at any stage before PICKED_UP.
 */
public enum OrderStatus {
    PLACED,
    CONFIRMED,
    PREPARING,
    READY,
    PICKED_UP,
    CANCELLED
}
