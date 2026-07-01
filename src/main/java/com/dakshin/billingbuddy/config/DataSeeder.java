package com.dakshin.billingbuddy.config;

import com.dakshin.billingbuddy.entities.Customer;
import com.dakshin.billingbuddy.entities.Product;
import com.dakshin.billingbuddy.entities.Role;
import com.dakshin.billingbuddy.entities.StoreSettings;
import com.dakshin.billingbuddy.entities.User;
import com.dakshin.billingbuddy.repository.CustomerRepo;
import com.dakshin.billingbuddy.repository.ProductRepo;
import com.dakshin.billingbuddy.repository.StoreSettingsRepo;
import com.dakshin.billingbuddy.repository.UserRepo;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;

@Component
public class DataSeeder implements ApplicationRunner {

    private final UserRepo userRepo;
    private final CustomerRepo customerRepo;
    private final StoreSettingsRepo settingsRepo;
    private final ProductRepo productRepo;
    private final PasswordEncoder passwordEncoder;

    public DataSeeder(UserRepo userRepo, CustomerRepo customerRepo,
                      StoreSettingsRepo settingsRepo, ProductRepo productRepo,
                      PasswordEncoder passwordEncoder) {
        this.userRepo = userRepo;
        this.customerRepo = customerRepo;
        this.settingsRepo = settingsRepo;
        this.productRepo = productRepo;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(ApplicationArguments args) {
        seedUsers();
        seedCustomers();
        seedSettings();
        ensureSettingsDefaults();
        migratePricesToInclusive();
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
                .estimatePrefix("EST")
                .nextEstimateSeq(1)
                .pricesMigratedToInclusive(true) // fresh install: prices are entered inclusive from day one
                .defaultGstRate(18)
                .build());
    }

    /** Backfill estimate numbering on pre-existing settings rows that predate these columns. */
    private void ensureSettingsDefaults() {
        settingsRepo.findById(1L).ifPresent(s -> {
            boolean changed = false;
            if (s.getEstimatePrefix() == null) { s.setEstimatePrefix("EST"); changed = true; }
            if (s.getNextEstimateSeq() == null) { s.setNextEstimateSeq(1); changed = true; }
            if (changed) settingsRepo.save(s);
        });
    }

    /**
     * One-time migration: older installs stored selling rates as PRE-tax values. Now that the
     * app treats rates as GST-INCLUSIVE, convert each selling rate to rate × (1 + GST%) so the
     * effective price the customer pays stays the same, and seed wholesale = selling where unset.
     * Guarded by a settings flag so it runs exactly once. (MRP is already inclusive by law.)
     */
    private void migratePricesToInclusive() {
        StoreSettings settings = settingsRepo.findById(1L).orElse(null);
        if (settings == null || Boolean.TRUE.equals(settings.getPricesMigratedToInclusive())) return;

        for (Product p : productRepo.findAll()) {
            BigDecimal gst = p.getGstRate() != null ? p.getGstRate() : BigDecimal.ZERO;
            if (p.getSellingRate() != null) {
                BigDecimal inclusive = p.getSellingRate()
                        .multiply(BigDecimal.valueOf(100).add(gst))
                        .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
                p.setSellingRate(inclusive);
            }
            if (p.getWholesaleRate() == null) {
                p.setWholesaleRate(p.getSellingRate());
            }
            productRepo.save(p);
        }

        settings.setPricesMigratedToInclusive(true);
        settingsRepo.save(settings);
    }
}
