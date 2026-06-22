package com.dakshin.billingbuddy.repository;

import com.dakshin.billingbuddy.entities.Product;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ProductRepo extends JpaRepository<Product, Long> {

    List<Product> findByCurrentStockLessThanEqualAndReorderLevelIsNotNull(int threshold);

    List<Product> findByNameContainingIgnoreCaseOrSkuCodeContainingIgnoreCaseOrBarcodeContainingIgnoreCase(
            String name, String skuCode, String barcode);
}
