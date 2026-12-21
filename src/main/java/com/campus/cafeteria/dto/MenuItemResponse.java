package com.campus.cafeteria.dto;

import com.campus.cafeteria.model.enums.FoodCategory;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * DTO for returning menu item details in API responses.
 * Maps all fields from the MenuItem entity.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MenuItemResponse {

    private Long id;
    private String name;
    private String description;
    private BigDecimal price;
    private FoodCategory category;
    private Boolean available;
    private LocalDate menuDate;
    private String imageUrl;
    private Integer quantityAvailable;
}

