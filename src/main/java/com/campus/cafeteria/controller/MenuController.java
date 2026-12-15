package com.campus.cafeteria.controller;

import com.campus.cafeteria.dto.MenuItemRequest;
import com.campus.cafeteria.dto.MenuItemResponse;
import com.campus.cafeteria.service.MenuService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

/**
 * REST controller for menu management.
 * Students can view the menu; admins can add, update, and delete menu items.
 */
@RestController
@RequestMapping("/api/menu")
@RequiredArgsConstructor
@Tag(name = "Menu", description = "Menu browsing and management endpoints")
public class MenuController {

    private final MenuService menuService;

    /**
     * Retrieve the menu for a given date.
     * Defaults to today's date if no date parameter is provided.
     *
     * @param date optional date filter (ISO format: yyyy-MM-dd)
     * @return list of menu items available on the specified date
     */
    @GetMapping
    @Operation(summary = "Get menu", description = "Retrieves all menu items for a given date (defaults to today)")
    public ResponseEntity<List<MenuItemResponse>> getMenu(
            @Parameter(description = "Menu date in ISO format (yyyy-MM-dd). Defaults to today.")
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {

        // Default to today if no date is supplied
        LocalDate menuDate = (date != null) ? date : LocalDate.now();
        List<MenuItemResponse> menu = menuService.getMenuByDate(menuDate);
        return ResponseEntity.ok(menu);
    }

    /**
     * Add a new menu item. Restricted to ADMIN role.
     *
     * @param request the menu item details
     * @return the created menu item
     */
    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Add menu item", description = "Creates a new menu item (admin only)")
    public ResponseEntity<MenuItemResponse> addMenuItem(@Valid @RequestBody MenuItemRequest request) {
        MenuItemResponse response = menuService.addMenuItem(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    /**
     * Update an existing menu item. Restricted to ADMIN role.
     *
     * @param id      the menu item ID
     * @param request the updated menu item details
     * @return the updated menu item
     */
    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Update menu item", description = "Updates an existing menu item by ID (admin only)")
    public ResponseEntity<MenuItemResponse> updateMenuItem(
            @Parameter(description = "Menu item ID") @PathVariable Long id,
            @Valid @RequestBody MenuItemRequest request) {
        MenuItemResponse response = menuService.updateMenuItem(id, request);
        return ResponseEntity.ok(response);
    }

    /**
     * Delete a menu item. Restricted to ADMIN role.
     *
     * @param id the menu item ID to delete
     */
    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Delete menu item", description = "Deletes a menu item by ID (admin only)")
    public ResponseEntity<Void> deleteMenuItem(
            @Parameter(description = "Menu item ID") @PathVariable Long id) {
        menuService.deleteMenuItem(id);
        return ResponseEntity.noContent().build();
    }
}
