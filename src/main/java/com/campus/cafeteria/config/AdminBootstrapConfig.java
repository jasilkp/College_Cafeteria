package com.campus.cafeteria.config;

import com.campus.cafeteria.model.User;
import com.campus.cafeteria.model.enums.UserRole;
import com.campus.cafeteria.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDateTime;

/**
 * Ensures an admin account exists on startup.
 * Uses admin@campus.edu / 1234 for local/academic profiles, and requires
 * explicit CAMPUSBITE_ADMIN_EMAIL / CAMPUSBITE_ADMIN_PASSWORD in the prod profile.
 */
@Slf4j
@Configuration
public class AdminBootstrapConfig {

    @Bean
    CommandLineRunner ensureDefaultAdmin(
            UserRepository users,
            PasswordEncoder passwordEncoder,
            Environment env,
            @Value("${campusbite.admin.email:}") String configuredEmail,
            @Value("${campusbite.admin.password:}") String configuredPassword) {
        return args -> {
            boolean isProd = env.acceptsProfiles(Profiles.of("prod"));
            String adminEmail = configuredEmail == null ? "" : configuredEmail.trim();
            String adminPassword = configuredPassword == null ? "" : configuredPassword;

            if (isProd && (adminEmail.isEmpty() || adminPassword.isEmpty())) {
                log.info("Skipping default admin seed in prod profile (CAMPUSBITE_ADMIN_EMAIL / CAMPUSBITE_ADMIN_PASSWORD not set).");
                return;
            }

            if (adminEmail.isEmpty()) {
                adminEmail = "admin@campus.edu";
            }
            if (adminPassword.isEmpty()) {
                adminPassword = "1234";
            }

            final String finalEmail = adminEmail;
            final String finalPassword = adminPassword;
            users.findByEmail(finalEmail).ifPresentOrElse(existing -> {
                if (!passwordEncoder.matches(finalPassword, existing.getPasswordHash())
                        || existing.getRole() != UserRole.ADMIN) {
                    existing.setPasswordHash(passwordEncoder.encode(finalPassword));
                    existing.setRole(UserRole.ADMIN);
                    users.save(existing);
                }
            }, () -> users.save(User.builder()
                    .name("Campus Admin")
                    .email(finalEmail)
                    .passwordHash(passwordEncoder.encode(finalPassword))
                    .role(UserRole.ADMIN)
                    .createdAt(LocalDateTime.now())
                    .build()));
        };
    }
}
