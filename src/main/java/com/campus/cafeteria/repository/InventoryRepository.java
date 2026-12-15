package com.campus.cafeteria.repository;

import com.campus.cafeteria.model.Inventory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/**
 * Repository interface for Inventory entity.
 * Supports querying daily inventory levels for menu items.
 */
@Repository
public interface InventoryRepository extends JpaRepository<Inventory, Long> {

    /**
     * Find the inventory record for a specific menu item on a specific date.
     *
     * @param menuItemId the menu item's ID
     * @param date       the inventory date
     * @return an Optional containing the inventory record if found
     */
    Optional<Inventory> findByMenuItemIdAndDate(Long menuItemId, LocalDate date);

    /**
     * Find all inventory records for a specific date.
     *
     * @param date the inventory date
     * @return list of inventory records for that date
     */
    List<Inventory> findByDate(LocalDate date);
}

