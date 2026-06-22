package com.dakshin.billingbuddy.repository;

import com.dakshin.billingbuddy.entities.Invoice;
import com.dakshin.billingbuddy.entities.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;

public interface InvoiceRepo extends JpaRepository<Invoice, Long> {

    List<Invoice> findAllByOrderByDateDesc();

    List<Invoice> findByCreatedByOrderByDateDesc(User createdBy);

    List<Invoice> findByDateBetween(Instant from, Instant to);

    List<Invoice> findByCreatedByAndDateBetween(User createdBy, Instant from, Instant to);
}
