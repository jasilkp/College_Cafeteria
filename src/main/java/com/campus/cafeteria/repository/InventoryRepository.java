package com.campus.cafeteria.repository;

import com.campus.cafeteria.model.Inventory;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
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
     * Find and pessimistically lock an inventory record during concurrent order placement
     * so two simultaneous orders cannot oversell the last unit.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT i FROM Inventory i WHERE i.menuItem.id = :menuItemId AND i.date = :date")
    Optional<Inventory> findByMenuItemIdAndDateForUpdate(@Param("menuItemId") Long menuItemId,
                                                         @Param("date") LocalDate date);

    /**
     * Find all inventory records for a specific date.
     *
     * @param date the inventory date
     * @return list of inventory records for that date
     */
    List<Inventory> findByDate(LocalDate date);

    /**
     * Delete all inventory records associated with a menu item.
     *
     * @param menuItemId the menu item's ID
     */
    void deleteByMenuItemId(Long menuItemId);
}

