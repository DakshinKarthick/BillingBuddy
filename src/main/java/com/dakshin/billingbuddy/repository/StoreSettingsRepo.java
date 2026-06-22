package com.dakshin.billingbuddy.repository;

import com.dakshin.billingbuddy.entities.StoreSettings;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StoreSettingsRepo extends JpaRepository<StoreSettings, Long> {
}
