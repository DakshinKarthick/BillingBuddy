package com.dakshin.billingbuddy.controller;

import com.dakshin.billingbuddy.dto.LoginRequest;
import com.dakshin.billingbuddy.dto.LoginResponse;
import com.dakshin.billingbuddy.dto.UserResponse;
import com.dakshin.billingbuddy.entities.User;
import com.dakshin.billingbuddy.exception.AuthException;
import com.dakshin.billingbuddy.exception.NotFoundException;
import com.dakshin.billingbuddy.repository.UserRepo;
import com.dakshin.billingbuddy.security.JwtUtil;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final UserRepo userRepo;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;

    public AuthController(UserRepo userRepo, PasswordEncoder passwordEncoder, JwtUtil jwtUtil) {
        this.userRepo = userRepo;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest request) {
        User user = userRepo.findByUsername(request.username())
                .orElseThrow(() -> new AuthException("Invalid username or password"));

        if (!user.isActive() || !passwordEncoder.matches(request.password(), user.getPassword())) {
            throw new AuthException("Invalid username or password");
        }

        String token = jwtUtil.generateToken(user.getUsername(), user.getRole().name());
        return new LoginResponse(token, toResponse(user));
    }

    @GetMapping("/me")
    public UserResponse me(Authentication authentication) {
        User user = userRepo.findByUsername(authentication.getName())
                .orElseThrow(() -> new NotFoundException("User not found"));
        return toResponse(user);
    }

    /** Public liveness probe — the desktop frontend polls this until the backend is ready. */
    @GetMapping("/health")
    public java.util.Map<String, String> health() {
        return java.util.Map.of("status", "ok");
    }

    private UserResponse toResponse(User user) {
        return new UserResponse(user.getId(), user.getUsername(), user.getFullName(), user.getRole());
    }
}
