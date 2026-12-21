package com.campus.cafeteria.model;

import com.campus.cafeteria.model.enums.FoodCategory;
import jakarta.persistence.*;
import jakarta.validation.constraints.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Represents a single item on the cafeteria menu.
 * Each item belongs to a food category and is available on a specific date.
 */
@Entity
@Table(name = "menu_items")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class MenuItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Display name of the menu item */
    @NotBlank(message = "Item name is required")
    @Size(max = 150, message = "Name must not exceed 150 characters")
    @Column(nullable = false, length = 150)
    private String name;

    /** Optional description of the item */
    @Size(max = 500, message = "Description must not exceed 500 characters")
    @Column(length = 500)
    private String description;

    /** Price in the local currency */
    @NotNull(message = "Price is required")
    @DecimalMin(value = "0.01", message = "Price must be greater than zero")
    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal price;

    /** Food category for filtering (VEG, NON_VEG, BEVERAGE, SNACK) */
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private FoodCategory category;

    /** Whether this item is currently available for ordering */
    @Column(nullable = false)
    @Builder.Default
    private boolean available = true;

    /** The date on which this item appears on the menu */
    @Column(name = "menu_date")
    private LocalDate menuDate;

    /** Optional image URL or resized data URI for displaying the dish photo */
    @Column(name = "image_url", columnDefinition = "TEXT")
    private String imageUrl;
}
