package com.dakshin.billingbuddy.controller;

import com.dakshin.billingbuddy.dto.CreateUserRequest;
import com.dakshin.billingbuddy.dto.UpdateUserRequest;
import com.dakshin.billingbuddy.dto.UserResponse;
import com.dakshin.billingbuddy.entities.Role;
import com.dakshin.billingbuddy.entities.User;
import com.dakshin.billingbuddy.exception.BadRequestException;
import com.dakshin.billingbuddy.exception.NotFoundException;
import com.dakshin.billingbuddy.repository.UserRepo;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/users")
public class UserController {

    private final UserRepo userRepo;
    private final PasswordEncoder passwordEncoder;

    public UserController(UserRepo userRepo, PasswordEncoder passwordEncoder) {
        this.userRepo = userRepo;
        this.passwordEncoder = passwordEncoder;
    }

    @GetMapping
    public List<UserResponse> getAll() {
        return userRepo.findAll().stream()
                .map(this::toResponse)
                .sorted((a, b) -> a.username().compareToIgnoreCase(b.username()))
                .toList();
    }

    @PostMapping
    public ResponseEntity<UserResponse> create(@Valid @RequestBody CreateUserRequest request) {
        if (userRepo.findByUsername(request.username().trim().toLowerCase()).isPresent()) {
            throw new BadRequestException("Username already exists");
        }

        Role role;
        try {
            role = Role.valueOf(request.role());
        } catch (IllegalArgumentException e) {
            throw new BadRequestException("Invalid role: " + request.role());
        }

        User user = User.builder()
                .username(request.username().trim().toLowerCase())
                .fullName(request.fullName().trim())
                .password(passwordEncoder.encode(request.password()))
                .role(role)
                .active(true)
                .build();

        User saved = userRepo.save(user);
        return new ResponseEntity<>(toResponse(saved), HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    public UserResponse update(
            @PathVariable Long id,
            @RequestBody UpdateUserRequest request,
            Authentication auth
    ) {
        User existing = userRepo.findById(id)
                .orElseThrow(() -> new NotFoundException("User not found: " + id));

        // Block deactivating your own account
        User currentUser = userRepo.findByUsername(auth.getName())
                .orElseThrow(() -> new NotFoundException("Current user not found"));
        if (currentUser.getId().equals(id) && Boolean.FALSE.equals(request.active())) {
            throw new BadRequestException("You cannot deactivate your own account");
        }

        if (request.fullName() != null) {
            existing.setFullName(request.fullName().trim());
        }
        if (request.password() != null && !request.password().isBlank()) {
            existing.setPassword(passwordEncoder.encode(request.password()));
        }
        if (request.role() != null) {
            try {
                existing.setRole(Role.valueOf(request.role()));
            } catch (IllegalArgumentException e) {
                throw new BadRequestException("Invalid role: " + request.role());
            }
        }
        if (request.active() != null) {
            existing.setActive(request.active());
        }

        return toResponse(userRepo.save(existing));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id, Authentication auth) {
        User currentUser = userRepo.findByUsername(auth.getName())
                .orElseThrow(() -> new NotFoundException("Current user not found"));
        if (currentUser.getId().equals(id)) {
            throw new BadRequestException("You cannot delete your own account");
        }
        if (!userRepo.existsById(id)) {
            throw new NotFoundException("User not found: " + id);
        }
        userRepo.deleteById(id);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }

    private UserResponse toResponse(User user) {
        return new UserResponse(user.getId(), user.getUsername(), user.getFullName(), user.getRole());
    }
}
