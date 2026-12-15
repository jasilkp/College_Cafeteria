package com.campus.cafeteria.config;

import com.campus.cafeteria.model.Inventory;
import com.campus.cafeteria.model.MenuItem;
import com.campus.cafeteria.model.User;
import com.campus.cafeteria.model.enums.FoodCategory;
import com.campus.cafeteria.model.enums.UserRole;
import com.campus.cafeteria.repository.InventoryRepository;
import com.campus.cafeteria.repository.MenuItemRepository;
import com.campus.cafeteria.repository.OrderRepository;
import com.campus.cafeteria.repository.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/** Adds safe, repeatable sample records only for the local H2 demo database. */
@Configuration
@Profile("local-h2")
public class DemoDataConfig {

    @Bean
    CommandLineRunner seedLocalDemoData(UserRepository users,
                                        MenuItemRepository menu,
                                        InventoryRepository inventory,
                                        OrderRepository orders,
                                        PasswordEncoder passwordEncoder) {
        return args -> {
            // Remove only the bundled demo student and that account's sample orders.
            users.findByEmail("student@campus.edu")
                    .filter(user -> user.getRole() == UserRole.STUDENT
                            && "Demo Student".equals(user.getName()))
                    .ifPresent(student -> {
                        orders.deleteAll(orders.findByUserId(student.getId()));
                        users.delete(student);
                    });

            String adminEmail = System.getenv("CAMPUSBITE_ADMIN_EMAIL");
            String adminPassword = System.getenv("CAMPUSBITE_ADMIN_PASSWORD");
            if (users.count() == 0 && adminEmail != null && !adminEmail.isBlank()
                    && adminPassword != null && !adminPassword.isBlank()) {
                users.save(User.builder().name("Campus Admin").email(adminEmail)
                        .passwordHash(passwordEncoder.encode(adminPassword))
                        .role(UserRole.ADMIN).createdAt(LocalDateTime.now()).build());
            }

            LocalDate today = LocalDate.now();
            menu.findByMenuDate(today).stream()
                    .filter(existing -> !List.of("Masala Dosa", "Paneer Rice Bowl", "Fresh Lime Soda")
                            .contains(existing.getName()))
                    .forEach(existing -> {
                        inventory.findByMenuItemIdAndDate(existing.getId(), today)
                                .ifPresent(inventory::delete);
                        menu.delete(existing);
                    });
            if (menu.findByMenuDate(today).isEmpty()) {
                List<MenuItem> items = menu.saveAll(List.of(
                        item("Masala Dosa", "Crisp dosa with potato masala and chutneys", "65.00", FoodCategory.VEG, today),
                        item("Paneer Rice Bowl", "Paneer, rice, and fresh vegetables", "120.00", FoodCategory.VEG, today),
                        item("Fresh Lime Soda", "Chilled lime soda", "35.00", FoodCategory.BEVERAGE, today)
                ));
                inventory.saveAll(items.stream().map(item -> Inventory.builder()
                        .menuItem(item).date(today).quantityAvailable(25).build()).toList());
            }
        };
    }

    private MenuItem item(String name, String description, String price,
                          FoodCategory category, LocalDate date) {
        return MenuItem.builder().name(name).description(description)
                .price(new BigDecimal(price)).category(category)
                .available(true).menuDate(date).build();
    }
}
