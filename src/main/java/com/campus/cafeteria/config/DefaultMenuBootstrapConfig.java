package com.campus.cafeteria.config;

import com.campus.cafeteria.model.Inventory;
import com.campus.cafeteria.model.MenuItem;
import com.campus.cafeteria.model.enums.FoodCategory;
import com.campus.cafeteria.repository.InventoryRepository;
import com.campus.cafeteria.repository.MenuItemRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * Ensures the 5 core daily menu items exist every day with starting stock set to 0
 * so the admin only needs to enter daily inventory quantities (or add extra items).
 */
@Configuration
public class DefaultMenuBootstrapConfig {

    private record DefaultDish(String name, String description, String price, FoodCategory category, String imageUrl) {}

    private static final List<DefaultDish> DEFAULT_DISHES = List.of(
            new DefaultDish("Appam", "Soft fermented rice pancake with crispy lacy edges", "40.00", FoodCategory.VEG, "/images/appam.jpg"),
            new DefaultDish("Chicken Curry", "Kerala-style spiced chicken curry with curry leaves", "130.00", FoodCategory.NON_VEG, "/images/chicken-curry.jpg"),
            new DefaultDish("Veg Curry", "Mixed vegetables simmered in spiced coconut gravy", "80.00", FoodCategory.VEG, "/images/veg-curry.jpg"),
            new DefaultDish("Porotta", "Flaky, layered golden-brown Kerala flatbread", "20.00", FoodCategory.VEG, "/images/porotta.jpg"),
            new DefaultDish("Idli", "Steamed rice cakes served with sambar and coconut chutney", "45.00", FoodCategory.VEG, "/images/idli.jpg")
    );

    @Bean
    CommandLineRunner ensureDefaultDailyMenu(MenuItemRepository menu, InventoryRepository inventory) {
        return args -> {
            LocalDate today = LocalDate.now();
            List<MenuItem> todayItems = menu.findByMenuDate(today);

            // Seed the 5 default dishes only when today's menu is empty
            // so items intentionally deleted by the admin are not recreated on restart.
            if (todayItems.isEmpty()) {
                for (DefaultDish dish : DEFAULT_DISHES) {
                    MenuItem saved = menu.save(MenuItem.builder()
                            .name(dish.name())
                            .description(dish.description())
                            .price(new BigDecimal(dish.price()))
                            .category(dish.category())
                            .available(true)
                            .menuDate(today)
                            .imageUrl(dish.imageUrl())
                            .build());
                    inventory.save(Inventory.builder()
                            .menuItem(saved)
                            .date(today)
                            .quantityAvailable(0)
                            .build());
                }
            }

            // Ensure every menu item for today has an inventory row (without overwriting existing stock)
            for (MenuItem item : menu.findByMenuDate(today)) {
                if (inventory.findByMenuItemIdAndDate(item.getId(), today).isEmpty()) {
                    inventory.save(Inventory.builder()
                            .menuItem(item)
                            .date(today)
                            .quantityAvailable(0)
                            .build());
                }
            }
        };
    }
}
