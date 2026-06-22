package com.dakshin.billingbuddy.controller;

import com.dakshin.billingbuddy.entities.Product;
import com.dakshin.billingbuddy.exception.NotFoundException;
import com.dakshin.billingbuddy.repository.ProductRepo;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/products")
public class ProductController {

    private final ProductRepo productRepo;

    public ProductController(ProductRepo productRepo) {
        this.productRepo = productRepo;
    }

    @GetMapping
    public List<Product> getAllProducts() {
        return productRepo.findAll();
    }

    @GetMapping("/search")
    public List<Product> searchProducts(@RequestParam("q") String q) {
        return productRepo.findByNameContainingIgnoreCaseOrSkuCodeContainingIgnoreCaseOrBarcodeContainingIgnoreCase(q, q, q);
    }

    @PostMapping
    public ResponseEntity<Product> addProduct(@RequestBody Product prod) {
        if (prod.getCurrentStock() == null && prod.getOpeningStock() != null) {
            prod.setCurrentStock(prod.getOpeningStock());
        }
        Product saved = productRepo.save(prod);
        return new ResponseEntity<>(saved, HttpStatus.CREATED);
    }

    @GetMapping("/low-stock")
    public List<Product> lowStock() {
        // Find products whose currentStock is at or below their reorder level
        // We use a JPQL approach via findAll + filter since reorderLevel is per-product
        return productRepo.findAll().stream()
                .filter(p -> p.getReorderLevel() != null
                        && p.getCurrentStock() != null
                        && p.getCurrentStock() <= p.getReorderLevel())
                .toList();
    }

    @PutMapping("/{id}")
    public Product updateProduct(@PathVariable Long id, @RequestBody Product prod) {
        Product existing = productRepo.findById(id)
                .orElseThrow(() -> new NotFoundException("Product not found: " + id));
        prod.setId(existing.getId());
        prod.setVersion(existing.getVersion());
        if (prod.getCurrentStock() == null && prod.getOpeningStock() != null) {
            prod.setCurrentStock(prod.getOpeningStock());
        }
        return productRepo.save(prod);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> removeProduct(@PathVariable Long id) {
        if (!productRepo.existsById(id)) {
            return new ResponseEntity<>(HttpStatus.NOT_FOUND);
        }
        productRepo.deleteById(id);
        return new ResponseEntity<>(HttpStatus.NO_CONTENT);
    }
}
