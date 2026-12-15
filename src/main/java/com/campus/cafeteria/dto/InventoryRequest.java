package com.campus.cafeteria.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

/**
 * DTO for creating or updating inventory for a menu item on a specific date.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class InventoryRequest {

    @NotNull(message = "Menu item ID is required")
    private Long menuItemId;

    @NotNull(message = "Quantity available is required")
    @Min(value = 0, message = "Quantity must be zero or positive")
    private Integer quantityAvailable;

    @NotNull(message = "Date is required")
    private LocalDate date;
}

