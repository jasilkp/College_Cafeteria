package com.campus.cafeteria.controller;

import com.campus.cafeteria.dto.OrderRequest;
import com.campus.cafeteria.dto.OrderResponse;
import com.campus.cafeteria.model.enums.OrderStatus;
import com.campus.cafeteria.model.User;
import com.campus.cafeteria.repository.UserRepository;
import com.campus.cafeteria.service.OrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * REST controller for order management.
 * Students can place and view their orders; admins can update order status.
 */
@RestController
@RequestMapping("/api/orders")
@RequiredArgsConstructor
@Tag(name = "Orders", description = "Order placement, tracking, and management endpoints")
public class OrderController {

    private final OrderService orderService;
    private final UserRepository userRepository;

    /**
     * Place a new order for the authenticated user.
     *
     * @param request the order details (items, pickup time)
     * @return the created order with digital token
     */
    @PostMapping
    @Operation(summary = "Place order", description = "Places a new cafeteria order for the authenticated user")
    public ResponseEntity<OrderResponse> placeOrder(@Valid @RequestBody OrderRequest request) {
        Long userId = getAuthenticatedUserId();
        OrderResponse response = orderService.placeOrder(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    /**
     * Retrieve all orders for the authenticated user.
     *
     * @return list of orders belonging to the current user
     */
    @GetMapping
    @Operation(summary = "Get user orders", description = "Retrieves all orders for the authenticated user")
    public ResponseEntity<List<OrderResponse>> getUserOrders() {
        Long userId = getAuthenticatedUserId();
        List<OrderResponse> orders = orderService.getUserOrders(userId);
        return ResponseEntity.ok(orders);
    }

    /** Retrieve all orders for the admin dashboard. */
    @GetMapping("/admin")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Get all orders", description = "Retrieves all cafeteria orders (admin only)")
    public ResponseEntity<List<OrderResponse>> getAllOrders() {
        return ResponseEntity.ok(orderService.getAllOrders());
    }

    /**
     * Retrieve a specific order by its ID.
     *
     * @param id the order ID
     * @return the order details
     */
    @GetMapping("/{id}")
    @Operation(summary = "Get order by ID", description = "Retrieves a specific order by its ID (admin or order owner)")
    public ResponseEntity<OrderResponse> getOrderById(
            @Parameter(description = "Order ID") @PathVariable Long id) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        boolean isAdmin = authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        Long userId = getAuthenticatedUserId();
        OrderResponse response = orderService.getOrderById(id, userId, isAdmin);
        return ResponseEntity.ok(response);
    }

    /**
     * Retrieve an order by its digital token.
     * Useful for pickup verification at the cafeteria counter.
     *
     * @param token the digital pickup token
     * @return the order details
     */
    @GetMapping("/token/{token}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Get order by token", description = "Retrieves an order by its digital pickup token")
    public ResponseEntity<OrderResponse> getOrderByToken(
            @Parameter(description = "Digital pickup token") @PathVariable String token) {
        OrderResponse response = orderService.getOrderByToken(token);
        return ResponseEntity.ok(response);
    }

    /** Confirm collection and invalidate the pickup token after the order is ready. */
    @PostMapping("/token/{token}/pickup")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Redeem pickup token", description = "Marks a ready order as picked up using its one-time token")
    public ResponseEntity<OrderResponse> redeemPickupToken(
            @Parameter(description = "Digital pickup token") @PathVariable String token) {
        return ResponseEntity.ok(orderService.redeemPickupToken(token));
    }

    /**
     * Update the status of an order. Restricted to ADMIN role.
     * Valid transitions: PLACED → CONFIRMED → PREPARING → READY → PICKED_UP
     *
     * @param id     the order ID
     * @param status the new order status
     * @return the updated order
     */
    @PatchMapping("/{id}/status")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Update order status", description = "Updates the status of an order (admin only)")
    public ResponseEntity<OrderResponse> updateStatus(
            @Parameter(description = "Order ID") @PathVariable Long id,
            @Parameter(description = "New order status") @RequestParam OrderStatus status) {
        OrderResponse response = orderService.updateOrderStatus(id, status);
        return ResponseEntity.ok(response);
    }

    /**
     * Cancel an order. Available to admins or the order owner.
     *
     * @param id the order ID to cancel
     */
    @DeleteMapping("/{id}")
    @Operation(summary = "Cancel order", description = "Cancels an order (admin or order owner)")
    public ResponseEntity<Void> cancelOrder(
            @Parameter(description = "Order ID") @PathVariable Long id) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        boolean isAdmin = authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        Long userId = getAuthenticatedUserId();
        orderService.cancelOrder(id, userId, isAdmin);
        return ResponseEntity.noContent().build();
    }

    /**
     * Helper method to extract the authenticated user's ID from the security context.
     *
     * @return the current user's database ID
     */
    private Long getAuthenticatedUserId() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        String email = authentication.getName();
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("Authenticated user not found: " + email));
        return user.getId();
    }
}
