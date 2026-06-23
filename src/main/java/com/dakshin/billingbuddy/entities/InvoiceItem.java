package com.dakshin.billingbuddy.entities;

import com.fasterxml.jackson.annotation.JsonBackReference;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;

@Entity
@Table(name = "invoice_items")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InvoiceItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "invoice_id", nullable = false)
    @JsonBackReference
    private Invoice invoice;

    @Column(name = "product_id")
    private Long productId;

    // Snapshot fields — so a later product edit doesn't rewrite invoice history
    private String name;

    @Column(name = "local_name")
    private String localName;

    @Column(name = "sku_code")
    private String skuCode;

    @Column(precision = 12, scale = 2)
    private BigDecimal mrp;

    @Column(precision = 12, scale = 2)
    private BigDecimal rate;

    private Integer qty;

    @Column(precision = 12, scale = 2)
    private BigDecimal discount;

    @Column(name = "gst_rate", precision = 5, scale = 2)
    private BigDecimal gstRate;
}
