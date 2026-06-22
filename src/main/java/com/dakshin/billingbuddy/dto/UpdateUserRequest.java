package com.dakshin.billingbuddy.dto;

public record UpdateUserRequest(
        String fullName,
        String password,
        String role,
        Boolean active
) {}
