package com.campus.cafeteria.config;

import com.campus.cafeteria.model.enums.UserRole;
import com.campus.cafeteria.repository.OrderRepository;
import com.campus.cafeteria.repository.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

/** Cleans up legacy bundled demo student records on the local H2 database. */
@Configuration
@Profile("local-h2")
public class DemoDataConfig {

    @Bean
    CommandLineRunner seedLocalDemoData(UserRepository users, OrderRepository orders) {
        return args -> users.findByEmail("student@campus.edu")
                .filter(user -> user.getRole() == UserRole.STUDENT
                        && "Demo Student".equals(user.getName()))
                .ifPresent(student -> {
                    orders.deleteAll(orders.findByUserId(student.getId()));
                    users.delete(student);
                });
    }
}
