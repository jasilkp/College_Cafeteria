package com.campus.cafeteria.repository;

import com.campus.cafeteria.model.enums.FoodCategory;
import com.campus.cafeteria.model.MenuItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;

/**
 * Repository interface for MenuItem entity.
 * Supports querying menu items by date, availability, and food category.
 */
@Repository
public interface MenuItemRepository extends JpaRepository<MenuItem, Long> {

    /**
     * Find all menu items scheduled for a specific date.
     *
     * @param date the menu date
     * @return list of menu items for that date
     */
    List<MenuItem> findByMenuDate(LocalDate date);

    /**
     * Find all available menu items for a specific date.
     *
     * @param date the menu date
     * @return list of available menu items for that date
     */
    List<MenuItem> findByMenuDateAndAvailableTrue(LocalDate date);

    /**
     * Find all menu items belonging to a specific food category.
     *
     * @param category the food category (VEG, NON_VEG, BEVERAGE, SNACK)
     * @return list of menu items in that category
     */
    List<MenuItem> findByCategory(FoodCategory category);
}

