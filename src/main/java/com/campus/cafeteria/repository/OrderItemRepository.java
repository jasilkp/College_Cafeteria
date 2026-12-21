package com.campus.cafeteria.repository;

import com.campus.cafeteria.model.OrderItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

/**
 * Repository interface for OrderItem entity.
 * Provides standard CRUD operations via JpaRepository.
 */
@Repository
public interface OrderItemRepository extends JpaRepository<OrderItem, Long> {
    boolean existsByMenuItemId(Long menuItemId);
}

