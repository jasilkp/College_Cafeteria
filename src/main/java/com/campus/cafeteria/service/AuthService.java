package com.campus.cafeteria.service;

import com.campus.cafeteria.dto.AuthResponse;
import com.campus.cafeteria.dto.LoginRequest;
import com.campus.cafeteria.dto.RegisterRequest;
import com.campus.cafeteria.exception.AuthenticationException;
import com.campus.cafeteria.model.User;
import com.campus.cafeteria.model.enums.UserRole;
import com.campus.cafeteria.repository.UserRepository;
import com.campus.cafeteria.security.JwtService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

/**
 * Service handling user registration and authentication.
 * Manages password encoding and JWT token generation.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    @Value("${campusbite.admin.email:admin@campus.edu}")
    private String defaultAdminEmail;

    /**
     * Register a new user account.
     * Validates that the email is not already in use, encodes the password,
     * persists the user, and returns a JWT token.
     *
     * @param request the registration details
     * @return AuthResponse containing the JWT token and user info
     * @throws AuthenticationException if the email is already registered
     */
    @Transactional
    public AuthResponse register(RegisterRequest request) {
        log.info("Registering new user with email: {}", request.getEmail());

        // Check if email is already taken
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new AuthenticationException("Email already registered: " + request.getEmail());
        }

        // Build and save the new user entity
        User user = User.builder()
                .name(request.getName())
                .email(request.getEmail())
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .role(UserRole.STUDENT) // Default role for new registrations
                .createdAt(LocalDateTime.now())
                .build();

        User savedUser = userRepository.save(user);
        log.info("User registered successfully with id: {}", savedUser.getId());

        // Generate JWT token for the newly registered user
        String token = jwtService.generateToken(savedUser.getEmail(), savedUser.getRole().name());

        return AuthResponse.builder()
                .token(token)
                .email(savedUser.getEmail())
                .name(savedUser.getName())
                .role(savedUser.getRole().name())
                .build();
    }

    /**
     * Authenticate an existing user with email and password.
     *
     * @param request the login credentials
     * @return AuthResponse containing the JWT token and user info
     * @throws AuthenticationException if credentials are invalid
     */
    public AuthResponse login(LoginRequest request) {
        String identifier = request.getEmail() == null ? "" : request.getEmail().trim();
        String lookupEmail = "admin".equalsIgnoreCase(identifier) ? defaultAdminEmail : identifier;
        log.info("Login attempt for: {}", identifier);

        // Find user by email
        User user = userRepository.findByEmail(lookupEmail)
                .orElseThrow(() -> new AuthenticationException("Invalid username/email or password"));

        // Verify the provided password against the stored hash
        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            throw new AuthenticationException("Invalid username/email or password");
        }

        log.info("User authenticated successfully: {}", user.getEmail());

        // Generate JWT token
        String token = jwtService.generateToken(user.getEmail(), user.getRole().name());

        return AuthResponse.builder()
                .token(token)
                .email(user.getEmail())
                .name(user.getName())
                .role(user.getRole().name())
                .build();
    }
}

