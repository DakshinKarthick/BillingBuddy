package com.dakshin.billingbuddy.dto;

import com.dakshin.billingbuddy.entities.Role;

public record UserResponse(Long id, String username, String fullName, Role role) {}
