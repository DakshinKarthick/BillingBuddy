package com.dakshin.billingbuddy.controller;

import com.dakshin.billingbuddy.entities.Customer;
import com.dakshin.billingbuddy.exception.BadRequestException;
import com.dakshin.billingbuddy.exception.NotFoundException;
import com.dakshin.billingbuddy.repository.CustomerRepo;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/customers")
public class CustomerController {

    private final CustomerRepo customerRepo;

    public CustomerController(CustomerRepo customerRepo) {
        this.customerRepo = customerRepo;
    }

    @GetMapping
    public List<Customer> getAll() {
        return customerRepo.findAllByOrderByNameAsc();
    }

    @PostMapping
    public ResponseEntity<Customer> create(@RequestBody Customer customer) {
        customer.setId(null);
        if (customer.getIsDefault() == null) {
            customer.setIsDefault(false);
        }
        Customer saved = customerRepo.save(customer);
        return new ResponseEntity<>(saved, HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    public Customer update(@PathVariable Long id, @RequestBody Customer customer) {
        Customer existing = customerRepo.findById(id)
                .orElseThrow(() -> new NotFoundException("Customer not found: " + id));
        existing.setName(customer.getName());
        existing.setPhone(customer.getPhone());
        existing.setAddress(customer.getAddress());
        existing.setGstNumber(customer.getGstNumber());
        // Don't allow changing isDefault via update
        return customerRepo.save(existing);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        Customer customer = customerRepo.findById(id)
                .orElseThrow(() -> new NotFoundException("Customer not found: " + id));
        if (Boolean.TRUE.equals(customer.getIsDefault())) {
            throw new BadRequestException("The default Walk-in Customer cannot be removed");
        }
        customerRepo.deleteById(id);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }
}
