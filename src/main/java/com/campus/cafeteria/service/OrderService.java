package com.campus.cafeteria.service;

import com.campus.cafeteria.dto.*;
import com.campus.cafeteria.exception.InsufficientInventoryException;
import com.campus.cafeteria.exception.InvalidOrderStateException;
import com.campus.cafeteria.exception.ResourceNotFoundException;
import com.campus.cafeteria.model.*;
import com.campus.cafeteria.model.enums.OrderStatus;
import org.springframework.security.access.AccessDeniedException;
import com.campus.cafeteria.repository.InventoryRepository;
import com.campus.cafeteria.repository.MenuItemRepository;
import com.campus.cafeteria.repository.OrderRepository;
import com.campus.cafeteria.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.security.SecureRandom;
import java.util.stream.Collectors;

/**
 * Service for managing customer orders.
 * Handles order placement with inventory validation, status updates,
 * digital token generation, and order cancellation with inventory restoration.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class OrderService {

    private static final String TOKEN_CHARACTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom TOKEN_RANDOM = new SecureRandom();
    private static final int TOKEN_LENGTH = 10;

    private final OrderRepository orderRepository;
    private final MenuItemRepository menuItemRepository;
    private final InventoryRepository inventoryRepository;
    private final UserRepository userRepository;

    /**
     * Place a new order for a user.
     * Validates menu item availability, checks and decrements inventory,
     * calculates totals, generates a digital token, and persists the order.
     *
     * @param userId  the ID of the user placing the order
     * @param request the order details (items and pickup time)
     * @return the created order details
     * @throws ResourceNotFoundException        if a menu item or user is not found
     * @throws InsufficientInventoryException    if inventory is insufficient for any item
     */
    @Transactional
    public OrderResponse placeOrder(Long userId, OrderRequest request) {
        log.info("Placing order for user id: {} with {} items", userId, request.getItems().size());

        // Fetch the user
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", userId));

        LocalDate today = LocalDate.now();
        List<OrderItem> orderItems = new ArrayList<>();
        BigDecimal totalAmount = BigDecimal.ZERO;

        // Validate each item, check inventory, and build order items
        for (OrderItemRequest itemRequest : request.getItems()) {
            // 1. Validate menu item exists and is available
            MenuItem menuItem = menuItemRepository.findById(itemRequest.getMenuItemId())
                    .orElseThrow(() -> new ResourceNotFoundException("MenuItem", itemRequest.getMenuItemId()));

            if (!menuItem.isAvailable()) {
                throw new ResourceNotFoundException(
                        "Menu item '" + menuItem.getName() + "' is currently unavailable");
            }

            // 2. Lock and check inventory for this item's menu date (falls back to today)
            LocalDate inventoryDate = menuItem.getMenuDate() != null ? menuItem.getMenuDate() : today;
            Inventory inventory = inventoryRepository.findByMenuItemIdAndDateForUpdate(
                            menuItem.getId(), inventoryDate)
                    .orElseThrow(() -> new InsufficientInventoryException(
                            menuItem.getName(), itemRequest.getQuantity(), 0));

            if (inventory.getQuantityAvailable() < itemRequest.getQuantity()) {
                throw new InsufficientInventoryException(
                        menuItem.getName(),
                        itemRequest.getQuantity(),
                        inventory.getQuantityAvailable());
            }

            // 3. Decrement inventory
            inventory.setQuantityAvailable(
                    inventory.getQuantityAvailable() - itemRequest.getQuantity());
            inventoryRepository.save(inventory);

            // 4. Calculate subtotal and build order item
            BigDecimal subtotal = menuItem.getPrice()
                    .multiply(BigDecimal.valueOf(itemRequest.getQuantity()));
            totalAmount = totalAmount.add(subtotal);

            OrderItem orderItem = OrderItem.builder()
                    .menuItem(menuItem)
                    .quantity(itemRequest.getQuantity())
                    .subtotal(subtotal)
                    .build();

            orderItems.add(orderItem);
        }

        // Generate a unique digital token for pickup verification
        String digitalToken = generateUniquePickupToken();

        // Build and save the order
        Order order = Order.builder()
                .user(user)
                .orderItems(orderItems)
                .status(OrderStatus.PLACED)
                .digitalToken(digitalToken)
                .pickupTime(request.getPickupTime())
                .createdAt(LocalDateTime.now())
                .totalAmount(totalAmount)
                .build();

        // Set the back-reference from each order item to the order
        orderItems.forEach(item -> item.setOrder(order));

        Order savedOrder = orderRepository.save(order);
        log.info("Order placed successfully with id: {}", savedOrder.getId());

        return mapToResponse(savedOrder);
    }

    /**
     * Get order details by order ID.
     *
     * @param orderId the order ID
     * @return the order details
     * @throws ResourceNotFoundException if the order is not found
     */
    @Transactional(readOnly = true)
    public OrderResponse getOrderById(Long orderId) {
        return getOrderById(orderId, null, true);
    }

    @Transactional(readOnly = true)
    public OrderResponse getOrderById(Long orderId, Long requesterUserId, boolean isAdmin) {
        log.info("Fetching order with id: {}", orderId);

        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order", orderId));

        if (!isAdmin && (requesterUserId == null || !order.getUser().getId().equals(requesterUserId))) {
            throw new AccessDeniedException("You do not have permission to view this order.");
        }

        return mapToResponse(order);
    }

    /**
     * Get all orders for a specific user.
     *
     * @param userId the user's ID
     * @return list of the user's orders
     */
    @Transactional(readOnly = true)
    public List<OrderResponse> getUserOrders(Long userId) {
        log.info("Fetching all orders for user id: {}", userId);

        return orderRepository.findByUserId(userId)
                .stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    /** Return every order for the admin operations dashboard. */
    @Transactional(readOnly = true)
    public List<OrderResponse> getAllOrders() {
        return orderRepository.findAll().stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    /**
     * Update the status of an order (admin operation).
     *
     * @param orderId   the order ID
     * @param newStatus the new order status
     * @return the updated order details
     * @throws ResourceNotFoundException if the order is not found
     */
    @Transactional
    public OrderResponse updateOrderStatus(Long orderId, OrderStatus newStatus) {
        log.info("Updating order {} status to: {}", orderId, newStatus);

        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order", orderId));

        if (newStatus == OrderStatus.PICKED_UP) {
            throw new InvalidOrderStateException(
                    "Pickup must be confirmed by looking up and redeeming the pickup token.");
        }
        if (!isAllowedAdminTransition(order.getStatus(), newStatus)) {
            throw new InvalidOrderStateException("Cannot change order status from "
                    + order.getStatus() + " to " + newStatus + ".");
        }

        order.setStatus(newStatus);
        Order updated = orderRepository.save(order);

        log.info("Order {} status updated to: {}", orderId, newStatus);
        return mapToResponse(updated);
    }

    /**
     * Find an order by its digital token (used for pickup verification).
     *
     * @param token the digital token
     * @return the order details
     * @throws ResourceNotFoundException if no order matches the token
     */
    @Transactional(readOnly = true)
    public OrderResponse getOrderByToken(String token) {
        Order order = findOrderByToken(token);
        return mapToResponse(order);
    }

    /** Redeem a customer's pickup token once their order is ready. */
    @Transactional
    public OrderResponse redeemPickupToken(String token) {
        Order order = findOrderByToken(token);
        if (order.getStatus() != OrderStatus.READY) {
            throw new InvalidOrderStateException(order.getStatus() == OrderStatus.PICKED_UP
                    ? "This pickup token has already been used."
                    : "This order is not ready for pickup yet.");
        }
        order.setStatus(OrderStatus.PICKED_UP);
        return mapToResponse(orderRepository.save(order));
    }

    private Order findOrderByToken(String token) {
        String normalizedToken = token == null ? "" : token.trim().toUpperCase();
        return orderRepository.findByDigitalToken(normalizedToken)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Order not found for the provided pickup token"));
    }

    private String generateUniquePickupToken() {
        String token;
        do {
            StringBuilder candidate = new StringBuilder(TOKEN_LENGTH);
            for (int i = 0; i < TOKEN_LENGTH; i++) {
                candidate.append(TOKEN_CHARACTERS.charAt(TOKEN_RANDOM.nextInt(TOKEN_CHARACTERS.length())));
            }
            token = candidate.toString();
        } while (orderRepository.existsByDigitalToken(token));
        return token;
    }

    private boolean isAllowedAdminTransition(OrderStatus current, OrderStatus next) {
        return switch (current) {
            case PLACED -> next == OrderStatus.CONFIRMED;
            case CONFIRMED -> next == OrderStatus.PREPARING;
            case PREPARING -> next == OrderStatus.READY;
            case READY, PICKED_UP, CANCELLED -> false;
        };
    }

    /**
     * Cancel an order if it is still in PLACED status.
     * Restores inventory for all items in the cancelled order.
     *
     * @param orderId the order ID to cancel
     * @param userId  the user ID (must own the order)
     * @return the cancelled order details
     * @throws ResourceNotFoundException    if the order is not found
     * @throws InvalidOrderStateException   if the order cannot be cancelled
     */
    @Transactional
    public OrderResponse cancelOrder(Long orderId, Long userId) {
        return cancelOrder(orderId, userId, false);
    }

    @Transactional
    public OrderResponse cancelOrder(Long orderId, Long userId, boolean isAdmin) {
        log.info("Cancelling order {} for user {} (admin={})", orderId, userId, isAdmin);

        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order", orderId));

        // Verify the order belongs to the requesting user unless caller is an admin
        if (!isAdmin && !order.getUser().getId().equals(userId)) {
            throw new InvalidOrderStateException("You can only cancel your own orders");
        }

        if (isAdmin) {
            if (order.getStatus() == OrderStatus.PICKED_UP || order.getStatus() == OrderStatus.CANCELLED) {
                throw new InvalidOrderStateException(
                        "Cannot cancel order with status: " + order.getStatus() + ".");
            }
        } else if (order.getStatus() != OrderStatus.PLACED) {
            throw new InvalidOrderStateException(
                    "Cannot cancel order with status: " + order.getStatus()
                            + ". Only orders with PLACED status can be cancelled.");
        }

        // Restore inventory for each order item
        LocalDate fallbackDate = order.getCreatedAt() != null
                ? order.getCreatedAt().toLocalDate()
                : LocalDate.now();
        for (OrderItem item : order.getOrderItems()) {
            LocalDate inventoryDate = item.getMenuItem().getMenuDate() != null
                    ? item.getMenuItem().getMenuDate()
                    : fallbackDate;
            inventoryRepository.findByMenuItemIdAndDate(item.getMenuItem().getId(), inventoryDate)
                    .ifPresent(inventory -> {
                        inventory.setQuantityAvailable(
                                inventory.getQuantityAvailable() + item.getQuantity());
                        inventoryRepository.save(inventory);
                        log.debug("Restored {} units of '{}' to inventory",
                                item.getQuantity(), item.getMenuItem().getName());
                    });
        }

        // Update order status to CANCELLED
        order.setStatus(OrderStatus.CANCELLED);
        Order cancelled = orderRepository.save(order);

        log.info("Order {} cancelled successfully", orderId);
        return mapToResponse(cancelled);
    }

    /**
     * Maps an Order entity to its response DTO, including all order items.
     *
     * @param order the entity to map
     * @return the mapped response DTO
     */
    private OrderResponse mapToResponse(Order order) {
        List<OrderItemResponse> itemResponses = order.getOrderItems()
                .stream()
                .map(item -> OrderItemResponse.builder()
                        .id(item.getId())
                        .menuItemName(item.getMenuItem().getName())
                        .quantity(item.getQuantity())
                        .subtotal(item.getSubtotal())
                        .build())
                .collect(Collectors.toList());

        return OrderResponse.builder()
                .id(order.getId())
                .customerName(order.getUser() != null ? order.getUser().getName() : null)
                .items(itemResponses)
                .status(order.getStatus())
                .digitalToken(order.getDigitalToken())
                .pickupTime(order.getPickupTime())
                .createdAt(order.getCreatedAt())
                .totalAmount(order.getTotalAmount())
                .build();
    }
}

