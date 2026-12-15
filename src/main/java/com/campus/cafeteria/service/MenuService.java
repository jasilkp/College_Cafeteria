package com.campus.cafeteria.service;

import com.campus.cafeteria.dto.MenuItemRequest;
import com.campus.cafeteria.dto.MenuItemResponse;
import com.campus.cafeteria.exception.ResourceNotFoundException;
import com.campus.cafeteria.model.MenuItem;
import com.campus.cafeteria.model.Inventory;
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
 * Service for managing cafeteria menu items.
 * Provides CRUD operations and date-based menu queries.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class MenuService {

    private final MenuItemRepository menuItemRepository;
    private final InventoryRepository inventoryRepository;

    /**
     * Get all available menu items for today's date.
     *
     * @return list of today's available menu items
     */
    public List<MenuItemResponse> getTodayMenu() {
        LocalDate today = LocalDate.now();
        log.info("Fetching today's menu for date: {}", today);

        return menuItemRepository.findByMenuDateAndAvailableTrue(today)
                .stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    /**
     * Get all menu items for a specific date (includes unavailable items).
     *
     * @param date the date to query
     * @return list of menu items for the specified date
     */
    public List<MenuItemResponse> getMenuByDate(LocalDate date) {
        log.info("Fetching menu for date: {}", date);

        return menuItemRepository.findByMenuDate(date)
                .stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    /**
     * Add a new menu item (admin operation).
     *
     * @param request the menu item details
     * @return the created menu item
     */
    @Transactional
    public MenuItemResponse addMenuItem(MenuItemRequest request) {
        log.info("Adding new menu item: {}", request.getName());

        MenuItem menuItem = MenuItem.builder()
                .name(request.getName())
                .description(request.getDescription())
                .price(request.getPrice())
                .category(request.getCategory())
                .available(request.getAvailable())
                .menuDate(request.getMenuDate())
                .build();

        MenuItem saved = menuItemRepository.save(menuItem);
        inventoryRepository.save(Inventory.builder()
                .menuItem(saved)
                .date(saved.getMenuDate())
                .quantityAvailable(request.getInitialQuantity() == null ? 0 : request.getInitialQuantity())
                .build());
        log.info("Menu item created with id: {}", saved.getId());

        return mapToResponse(saved);
    }

    /**
     * Update an existing menu item (admin operation).
     *
     * @param id      the ID of the menu item to update
     * @param request the updated menu item details
     * @return the updated menu item
     * @throws ResourceNotFoundException if the menu item is not found
     */
    @Transactional
    public MenuItemResponse updateMenuItem(Long id, MenuItemRequest request) {
        log.info("Updating menu item with id: {}", id);

        MenuItem menuItem = menuItemRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("MenuItem", id));

        menuItem.setName(request.getName());
        menuItem.setDescription(request.getDescription());
        menuItem.setPrice(request.getPrice());
        menuItem.setCategory(request.getCategory());
        menuItem.setAvailable(request.getAvailable());
        menuItem.setMenuDate(request.getMenuDate());

        MenuItem updated = menuItemRepository.save(menuItem);
        log.info("Menu item updated successfully: {}", updated.getId());

        return mapToResponse(updated);
    }

    /**
     * Delete a menu item by ID (admin operation).
     *
     * @param id the ID of the menu item to delete
     * @throws ResourceNotFoundException if the menu item is not found
     */
    @Transactional
    public void deleteMenuItem(Long id) {
        log.info("Deleting menu item with id: {}", id);

        if (!menuItemRepository.existsById(id)) {
            throw new ResourceNotFoundException("MenuItem", id);
        }

        menuItemRepository.deleteById(id);
        log.info("Menu item deleted successfully: {}", id);
    }

    /**
     * Maps a MenuItem entity to its response DTO.
     *
     * @param menuItem the entity to map
     * @return the mapped response DTO
     */
    private MenuItemResponse mapToResponse(MenuItem menuItem) {
        return MenuItemResponse.builder()
                .id(menuItem.getId())
                .name(menuItem.getName())
                .description(menuItem.getDescription())
                .price(menuItem.getPrice())
                .category(menuItem.getCategory())
                .available(menuItem.isAvailable())
                .menuDate(menuItem.getMenuDate())
                .build();
    }
}

