package com.dakshin.billingbuddy.repository;

import com.dakshin.billingbuddy.entities.StoreSettings;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface StoreSettingsRepo extends JpaRepository<StoreSettings, Long> {

    /**
     * Fetch the settings row with a row-level write lock, so two cashiers saving a bill
     * at the same instant can't read the same next invoice number. The second transaction
     * waits for the first to commit, then sees the incremented value.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from StoreSettings s where s.id = :id")
    Optional<StoreSettings> findByIdForUpdate(@Param("id") Long id);
}
