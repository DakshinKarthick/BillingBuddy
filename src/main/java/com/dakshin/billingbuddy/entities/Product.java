package com.dakshin.billingbuddy.entities;
import jakarta.persistence.*;
import lombok.Data;

@Entity
@Table(name = "products")
@Data
public class Product {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "sku_code", unique = true, nullable = false)
    private String skuCode;

    private String barcode;

    private String name;

    @Column(name = "local_name")
    private String localName;

    private String brand;

    @Column(name = "unit_measure")
    private String unitMeasure;

    @Column(name = "purchase_rate")
    private java.math.BigDecimal purchaseRate;

    @Column(name = "selling_rate")
    private java.math.BigDecimal sellingRate;

    private java.math.BigDecimal mrp;

    @Column(name = "reorder_level")
    private Integer reorderLevel;

    @Column(name = "opening_stock")
    private Integer openingStock;

    @Column(name = "is_active")
    private Boolean isActive;
}
