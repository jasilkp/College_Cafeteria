package com.campus.cafeteria.service;

import com.campus.cafeteria.dto.InventoryRequest;
import com.campus.cafeteria.dto.InventoryResponse;
import com.campus.cafeteria.exception.ResourceNotFoundException;
import com.campus.cafeteria.model.Inventory;
import com.campus.cafeteria.model.MenuItem;
import com.campus.cafeteria.repository.InventoryRepository;
import com.campus.cafeteria.repository.MenuItemRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;
import java.util.stream.Collectors;

/**
 * Service for managing daily inventory of menu items.
 * Tracks available quantities per menu item per day and supports
 * initialization, updates, and date-based queries.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class InventoryService {

    private final InventoryRepository inventoryRepository;
    private final MenuItemRepository menuItemRepository;

    /**
     * Get all inventory records for a specific date.
     *
     * @param date the date to query
     * @return list of inventory entries for that date
     */
    public List<InventoryResponse> getInventoryByDate(LocalDate date) {
        log.info("Fetching inventory for date: {}", date);

        return inventoryRepository.findByDate(date)
                .stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    /**
     * Update inventory for a specific menu item on a specific date.
     * Creates a new inventory record if one does not exist, or updates
     * the existing record.
     *
     * @param request the inventory update details
     * @return the updated inventory entry
     * @throws ResourceNotFoundException if the menu item is not found
     */
    @Transactional
    public InventoryResponse updateInventory(InventoryRequest request) {
        log.info("Updating inventory for menu item {} on date {}",
                request.getMenuItemId(), request.getDate());

        // Validate that the menu item exists
        MenuItem menuItem = menuItemRepository.findById(request.getMenuItemId())
                .orElseThrow(() -> new ResourceNotFoundException("MenuItem", request.getMenuItemId()));

        // Find existing inventory or create a new one
        Inventory inventory = inventoryRepository
                .findByMenuItemIdAndDate(request.getMenuItemId(), request.getDate())
                .orElse(Inventory.builder()
                        .menuItem(menuItem)
                        .date(request.getDate())
                        .build());

        inventory.setQuantityAvailable(request.getQuantityAvailable());
        Inventory saved = inventoryRepository.save(inventory);

        log.info("Inventory updated: item={}, date={}, quantity={}",
                menuItem.getName(), request.getDate(), request.getQuantityAvailable());

        return mapToResponse(saved);
    }

    /**
     * Initialize a daily inventory entry for a menu item with a given quantity.
     * If an entry already exists for this item on this date, it will be updated.
     *
     * @param date       the date for the inventory entry
     * @param menuItemId the menu item ID
     * @param quantity   the initial quantity available
     * @return the created/updated inventory entry
     * @throws ResourceNotFoundException if the menu item is not found
     */
    @Transactional
    public InventoryResponse initializeDailyInventory(LocalDate date, Long menuItemId, int quantity) {
        log.info("Initializing daily inventory: menuItem={}, date={}, quantity={}",
                menuItemId, date, quantity);

        MenuItem menuItem = menuItemRepository.findById(menuItemId)
                .orElseThrow(() -> new ResourceNotFoundException("MenuItem", menuItemId));

        // Check if inventory already exists for this item and date
        Inventory inventory = inventoryRepository
                .findByMenuItemIdAndDate(menuItemId, date)
                .orElse(Inventory.builder()
                        .menuItem(menuItem)
                        .date(date)
                        .build());

        inventory.setQuantityAvailable(quantity);
        Inventory saved = inventoryRepository.save(inventory);

        log.info("Daily inventory initialized: id={}, item='{}', date={}, qty={}",
                saved.getId(), menuItem.getName(), date, quantity);

        return mapToResponse(saved);
    }

    /**
     * Maps an Inventory entity to its response DTO.
     *
     * @param inventory the entity to map
     * @return the mapped response DTO
     */
    private InventoryResponse mapToResponse(Inventory inventory) {
        return InventoryResponse.builder()
                .id(inventory.getId())
                .menuItemId(inventory.getMenuItem().getId())
                .menuItemName(inventory.getMenuItem().getName())
                .quantityAvailable(inventory.getQuantityAvailable())
                .date(inventory.getDate())
                .build();
    }
}

