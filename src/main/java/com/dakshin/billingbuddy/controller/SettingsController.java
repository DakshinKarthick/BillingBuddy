package com.dakshin.billingbuddy.controller;

import com.dakshin.billingbuddy.entities.StoreSettings;
import com.dakshin.billingbuddy.exception.NotFoundException;
import com.dakshin.billingbuddy.repository.StoreSettingsRepo;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/settings")
public class SettingsController {

    private final StoreSettingsRepo settingsRepo;

    public SettingsController(StoreSettingsRepo settingsRepo) {
        this.settingsRepo = settingsRepo;
    }

    @GetMapping
    public StoreSettings getSettings() {
        return settingsRepo.findById(1L)
                .orElseThrow(() -> new NotFoundException("Settings not found"));
    }

    @PutMapping
    public StoreSettings updateSettings(@RequestBody StoreSettings settings) {
        StoreSettings existing = settingsRepo.findById(1L)
                .orElseThrow(() -> new NotFoundException("Settings not found"));
        existing.setCompanyName(settings.getCompanyName());
        existing.setAddress(settings.getAddress());
        existing.setGstNumber(settings.getGstNumber());
        existing.setPhone(settings.getPhone());
        existing.setInvoicePrefix(settings.getInvoicePrefix());
        existing.setDefaultGstRate(settings.getDefaultGstRate());
        existing.setInvoiceFooter(settings.getInvoiceFooter());
        existing.setDefaultReorderLevel(settings.getDefaultReorderLevel());
        existing.setAutoPrint(settings.getAutoPrint());
        existing.setSupabaseUrl(settings.getSupabaseUrl());
        existing.setSupabaseServiceKey(settings.getSupabaseServiceKey());
        existing.setKeyboardShortcutsEnabled(settings.getKeyboardShortcutsEnabled());
        existing.setLocalCompanyName(settings.getLocalCompanyName());
        existing.setLocalAddress(settings.getLocalAddress());
        existing.setLocalColItem(settings.getLocalColItem());
        existing.setLocalColQty(settings.getLocalColQty());
        existing.setLocalColRate(settings.getLocalColRate());
        existing.setLocalColAmount(settings.getLocalColAmount());
        // Don't allow setting nextInvoiceSeq from this endpoint
        return settingsRepo.save(existing);
    }
}
