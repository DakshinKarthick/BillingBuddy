package com.dakshin.billingbuddy.repository;

import com.dakshin.billingbuddy.entities.InvoiceItem;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InvoiceItemRepo extends JpaRepository<InvoiceItem, Long> {
}
