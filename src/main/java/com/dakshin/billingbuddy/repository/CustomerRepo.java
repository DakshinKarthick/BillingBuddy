package com.dakshin.billingbuddy.repository;

import com.dakshin.billingbuddy.entities.Customer;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CustomerRepo extends JpaRepository<Customer, Long> {
    List<Customer> findAllByOrderByNameAsc();
}
