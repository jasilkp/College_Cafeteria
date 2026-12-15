package com.campus.cafeteria.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * DTO for authentication responses.
 * Returned after successful registration or login, containing a JWT token
 * along with basic user information.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AuthResponse {

    /** JWT access token for subsequent authenticated requests */
    private String token;

    /** Authenticated user's email */
    private String email;

    /** Authenticated user's display name */
    private String name;

    /** Authenticated user's role (STUDENT or ADMIN) */
    private String role;
}

