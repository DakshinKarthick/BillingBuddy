package com.dakshin.billingbuddy.controller;

import com.dakshin.billingbuddy.entities.Product;
import com.dakshin.billingbuddy.repository.ProductRepo;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
public class ProductController {

    @Autowired
    private ProductRepo productRepo;

    @GetMapping("/products")
    public List<Product> getAllProducts() {
        return productRepo.findAll();
    }
}