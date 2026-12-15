package com.campus.cafeteria.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.Min;
import lombok.*;

import java.time.LocalDate;

/**
 * Tracks the available quantity of a menu item for a specific date.
 * Unique constraint on (menuItem, date) ensures one inventory record per item per day.
 */
@Entity
@Table(name = "inventory", uniqueConstraints = {
        @UniqueConstraint(columnNames = {"menu_item_id", "date"})
})
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Inventory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** The menu item this inventory record tracks */
    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "menu_item_id", nullable = false)
    private MenuItem menuItem;

    /** Number of units available for ordering */
    @Min(value = 0, message = "Quantity available cannot be negative")
    @Column(name = "quantity_available", nullable = false)
    private int quantityAvailable;

    /** The date this inventory record applies to */
    @Column(nullable = false)
    private LocalDate date;
}
