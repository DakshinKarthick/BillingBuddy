package com.dakshin.billingbuddy.entities;

import jakarta.persistence.*;
import lombok.Data;

import java.math.BigDecimal;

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

    @Column(name = "hsn_code")
    private String hsnCode;

    @Column(name = "gst_rate")
    private BigDecimal gstRate;

    @Column(name = "purchase_rate")
    private BigDecimal purchaseRate;

    @Column(name = "selling_rate")
    private BigDecimal sellingRate;

    /** Wholesale price (GST-inclusive). Shown as a reference on the billing screen. */
    @Column(name = "wholesale_rate")
    private BigDecimal wholesaleRate;

    private BigDecimal mrp;

    @Column(name = "reorder_level")
    private Integer reorderLevel;

    @Column(name = "opening_stock")
    private Integer openingStock;

    @Column(name = "current_stock")
    private Integer currentStock;

    @Column(name = "is_active")
    private Boolean isActive;

    @Version
    private Long version;
}
