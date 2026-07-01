package com.dakshin.billingbuddy.entities;

import com.fasterxml.jackson.annotation.JsonManagedReference;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "invoices")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Invoice {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "invoice_number", unique = true, nullable = false)
    private String invoiceNumber;

    @Column(nullable = false)
    private Instant date;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "customer_id", nullable = false)
    private Customer customer;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_mode", nullable = false)
    private PaymentMode paymentMode;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by", nullable = false)
    private User createdBy;

    @Column(name = "created_by_name")
    private String createdByName;

    @Column(name = "sub_total", precision = 12, scale = 2)
    private BigDecimal subTotal;

    @Column(name = "discount_total", precision = 12, scale = 2)
    private BigDecimal discountTotal;

    @Column(name = "taxable_total", precision = 12, scale = 2)
    private BigDecimal taxableTotal;

    @Column(name = "cgst_total", precision = 12, scale = 2)
    private BigDecimal cgstTotal;

    @Column(name = "sgst_total", precision = 12, scale = 2)
    private BigDecimal sgstTotal;

    @Column(name = "gst_total", precision = 12, scale = 2)
    private BigDecimal gstTotal;

    @Column(name = "round_off", precision = 12, scale = 2)
    private BigDecimal roundOff;

    @Column(name = "grand_total", precision = 12, scale = 2)
    private BigDecimal grandTotal;

    /** True for non-tax "Estimated Bill" slips (the everyday default). Deletable by ADMIN/MANAGER. */
    @Column(name = "estimated")
    private Boolean estimated;

    @OneToMany(mappedBy = "invoice", cascade = CascadeType.ALL, orphanRemoval = true)
    @JsonManagedReference
    @Builder.Default
    private List<InvoiceItem> items = new ArrayList<>();
}
