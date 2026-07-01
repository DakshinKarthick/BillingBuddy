package com.dakshin.billingbuddy.entities;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "store_settings")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StoreSettings {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "company_name")
    private String companyName;

    private String address;

    @Column(name = "gst_number")
    private String gstNumber;

    private String phone;

    @Column(name = "invoice_prefix")
    private String invoicePrefix;

    @Column(name = "next_invoice_seq")
    private Integer nextInvoiceSeq;

    /** Separate numbering for estimated bills, kept apart from the tax-invoice sequence. */
    @Column(name = "estimate_prefix")
    private String estimatePrefix;

    @Column(name = "next_estimate_seq")
    private Integer nextEstimateSeq;

    /** One-time guard: true once existing pre-tax selling rates were converted to GST-inclusive. */
    @Column(name = "prices_migrated_to_inclusive")
    private Boolean pricesMigratedToInclusive;

    @Column(name = "default_gst_rate")
    private Integer defaultGstRate;

    /** Free text printed at the bottom of every invoice (terms, thank-you note). */
    @Column(name = "invoice_footer", length = 500)
    private String invoiceFooter;

    /** Reorder level pre-filled when adding a new product. */
    @Column(name = "default_reorder_level")
    private Integer defaultReorderLevel;

    /** When true, a saved bill prints automatically (silently, via kiosk printing). */
    @Column(name = "auto_print")
    private Boolean autoPrint;

    /** Supabase project URL for "Publish to Web" (overrides application.properties). */
    @Column(name = "supabase_url")
    private String supabaseUrl;

    /** Supabase secret (service_role) key for publishing. */
    @Column(name = "supabase_service_key", length = 500)
    private String supabaseServiceKey;

    /** When true, the billing screen's keyboard shortcuts are active. */
    @Column(name = "keyboard_shortcuts_enabled")
    private Boolean keyboardShortcutsEnabled;

    @Column(name = "local_company_name")
    private String localCompanyName;

    @Column(name = "local_address")
    private String localAddress;

    @Column(name = "local_col_item")
    private String localColItem;

    @Column(name = "local_col_qty")
    private String localColQty;

    @Column(name = "local_col_rate")
    private String localColRate;

    @Column(name = "local_col_amount")
    private String localColAmount;

    @Column(name = "invoice_top_header")
    private String invoiceTopHeader;

    @Column(name = "local_invoice_top_header")
    private String localInvoiceTopHeader;

    @Column(name = "local_invoice_footer", length = 500)
    private String localInvoiceFooter;
}
