package com.dakshin.billingbuddy.config;

import com.dakshin.billingbuddy.entities.Customer;
import com.dakshin.billingbuddy.entities.Role;
import com.dakshin.billingbuddy.entities.StoreSettings;
import com.dakshin.billingbuddy.entities.User;
import com.dakshin.billingbuddy.repository.CustomerRepo;
import com.dakshin.billingbuddy.repository.StoreSettingsRepo;
import com.dakshin.billingbuddy.repository.UserRepo;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public class DataSeeder implements ApplicationRunner {

    private final UserRepo userRepo;
    private final CustomerRepo customerRepo;
    private final StoreSettingsRepo settingsRepo;
    private final PasswordEncoder passwordEncoder;

    public DataSeeder(UserRepo userRepo, CustomerRepo customerRepo,
                      StoreSettingsRepo settingsRepo, PasswordEncoder passwordEncoder) {
        this.userRepo = userRepo;
        this.customerRepo = customerRepo;
        this.settingsRepo = settingsRepo;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(ApplicationArguments args) {
        seedUsers();
        seedCustomers();
        seedSettings();
    }

    private void seedUsers() {
        seedUser("admin", "admin123", "Admin User", Role.ADMIN);
        seedUser("manager", "manager123", "Manager User", Role.MANAGER);
        seedUser("cashier", "cashier123", "Cashier User", Role.CASHIER);
    }

    private void seedUser(String username, String rawPassword, String fullName, Role role) {
        if (userRepo.findByUsername(username).isPresent()) return;

        userRepo.save(User.builder()
                .username(username)
                .password(passwordEncoder.encode(rawPassword))
                .fullName(fullName)
                .role(role)
                .active(true)
                .build());
    }

    private void seedCustomers() {
        if (customerRepo.count() > 0) return;

        customerRepo.save(Customer.builder()
                .name("Walk-in Customer")
                .phone("")
                .address("")
                .gstNumber("")
                .isDefault(true)
                .build());

        customerRepo.save(Customer.builder()
                .name("Ramesh Stores")
                .phone("9876543210")
                .address("Main Bazaar, Madurai")
                .gstNumber("33AAACR1234F1Z2")
                .isDefault(false)
                .build());

        customerRepo.save(Customer.builder()
                .name("Lakshmi Traders")
                .phone("9876512345")
                .address("Anna Nagar, Chennai")
                .gstNumber("")
                .isDefault(false)
                .build());
    }

    private void seedSettings() {
        if (settingsRepo.count() > 0) return;

        settingsRepo.save(StoreSettings.builder()
                .companyName("BillingBuddy General Store")
                .address("12, Market Street, Madurai, Tamil Nadu")
                .gstNumber("33ABCDE1234F1Z5")
                .phone("9000012345")
                .invoicePrefix("INV")
                .nextInvoiceSeq(1)
                .defaultGstRate(18)
                .build());
    }
}
