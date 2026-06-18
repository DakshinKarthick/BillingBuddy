package com.dakshin.billingbuddy.repository;
import com.dakshin.billingbuddy.entities.Product;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProductRepo extends JpaRepository<Product, Long>{

}
