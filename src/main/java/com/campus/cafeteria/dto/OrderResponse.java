package com.campus.cafeteria.dto;

import com.campus.cafeteria.model.enums.OrderStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

/**
 * DTO for returning order details in API responses.
 * Includes order metadata, status, digital token, and a list of order items.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OrderResponse {

    private Long id;
    private String customerName;
    private List<OrderItemResponse> items;
    private OrderStatus status;
    private String digitalToken;
    private LocalDateTime pickupTime;
    private LocalDateTime createdAt;
    private BigDecimal totalAmount;
}

