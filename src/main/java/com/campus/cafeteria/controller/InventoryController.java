package com.campus.cafeteria.controller;

import com.campus.cafeteria.dto.InventoryRequest;
import com.campus.cafeteria.dto.InventoryResponse;
import com.campus.cafeteria.service.InventoryService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

/**
 * REST controller for inventory management.
 * Allows viewing current stock levels and admin updates to inventory quantities.
 */
@RestController
@RequestMapping("/api/inventory")
@RequiredArgsConstructor
@Tag(name = "Inventory", description = "Inventory viewing and management endpoints")
public class InventoryController {

    private final InventoryService inventoryService;

    /**
     * Retrieve inventory for a given date.
     * Defaults to today's date if no date parameter is provided.
     *
     * @param date optional date filter (ISO format: yyyy-MM-dd)
     * @return list of inventory entries for the specified date
     */
    @GetMapping
    @Operation(summary = "Get inventory", description = "Retrieves inventory for a given date (defaults to today)")
    public ResponseEntity<List<InventoryResponse>> getInventory(
            @Parameter(description = "Inventory date in ISO format (yyyy-MM-dd). Defaults to today.")
            @RequestParam(required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {

        // Default to today if no date is supplied
        LocalDate inventoryDate = (date != null) ? date : LocalDate.now();
        List<InventoryResponse> inventory = inventoryService.getInventoryByDate(inventoryDate);
        return ResponseEntity.ok(inventory);
    }

    /**
     * Update inventory for a menu item. Restricted to ADMIN role.
     *
     * @param request the inventory update details (menuItemId, quantity, date)
     * @return the updated inventory entry
     */
    @PutMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Update inventory", description = "Updates inventory quantity for a menu item (admin only)")
    public ResponseEntity<InventoryResponse> updateInventory(@Valid @RequestBody InventoryRequest request) {
        InventoryResponse response = inventoryService.updateInventory(request);
        return ResponseEntity.ok(response);
    }
}
