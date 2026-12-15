package com.campus.cafeteria.repository;

import com.campus.cafeteria.model.Order;
import com.campus.cafeteria.model.enums.OrderStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * Repository interface for Order entity.
 * Supports querying orders by user, status, and digital token.
 */
@Repository
public interface OrderRepository extends JpaRepository<Order, Long> {

    /**
     * Find all orders placed by a specific user.
     *
     * @param userId the user's ID
     * @return list of orders for that user
     */
    List<Order> findByUserId(Long userId);

    /**
     * Find all orders for a user filtered by order status.
     *
     * @param userId the user's ID
     * @param status the order status to filter by
     * @return list of matching orders
     */
    List<Order> findByUserIdAndStatus(Long userId, OrderStatus status);

    /**
     * Find an order by its unique digital token (used for pickup verification).
     *
     * @param token the digital token string
     * @return an Optional containing the order if found
     */
    Optional<Order> findByDigitalToken(String token);

    boolean existsByDigitalToken(String token);

    /**
     * Find all orders with a specific status.
     *
     * @param status the order status
     * @return list of orders with that status
     */
    List<Order> findByStatus(OrderStatus status);
}

