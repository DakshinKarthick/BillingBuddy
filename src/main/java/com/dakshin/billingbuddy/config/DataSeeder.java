package com.dakshin.billingbuddy.config;

import com.dakshin.billingbuddy.entities.Role;
import com.dakshin.billingbuddy.entities.User;
import com.dakshin.billingbuddy.repository.UserRepo;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public class DataSeeder implements ApplicationRunner {

    private final UserRepo userRepo;
    private final PasswordEncoder passwordEncoder;

    public DataSeeder(UserRepo userRepo, PasswordEncoder passwordEncoder) {
        this.userRepo = userRepo;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(ApplicationArguments args) {
        seed("admin", "admin123", "Admin User", Role.ADMIN);
        seed("manager", "manager123", "Manager User", Role.MANAGER);
        seed("cashier", "cashier123", "Cashier User", Role.CASHIER);
    }

    private void seed(String username, String rawPassword, String fullName, Role role) {
        if (userRepo.findByUsername(username).isPresent()) return;

        userRepo.save(User.builder()
                .username(username)
                .password(passwordEncoder.encode(rawPassword))
                .fullName(fullName)
                .role(role)
                .active(true)
                .build());
    }
}
