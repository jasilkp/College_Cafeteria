package com.campus.cafeteria.dto;

import com.campus.cafeteria.model.enums.FoodCategory;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * DTO for creating or updating a menu item.
 * Used by admin endpoints to manage the cafeteria menu.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MenuItemRequest {

    @NotBlank(message = "Menu item name is required")
    @Size(max = 200, message = "Name must not exceed 200 characters")
    private String name;

    @Size(max = 500, message = "Description must not exceed 500 characters")
    private String description;

    @NotNull(message = "Price is required")
    @Positive(message = "Price must be positive")
    private BigDecimal price;

    @NotNull(message = "Category is required")
    private FoodCategory category;

    @NotNull(message = "Availability status is required")
    private Boolean available;

    @NotNull(message = "Menu date is required")
    private LocalDate menuDate;

    /** Initial stock for the item's menu date; omitted by older API clients. */
    @Min(value = 0, message = "Initial quantity cannot be negative")
    private Integer initialQuantity;

    /** Optional photo URL, local asset path, or base64 data URI. */
    private String imageUrl;
}

