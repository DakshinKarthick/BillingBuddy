package com.dakshin.billingbuddy.dto;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record InvoiceResponse(
        Long id,
        String invoiceNumber,
        Instant date,
        Long customerId,
        String paymentMode,
        Long createdBy,
        String createdByName,
        BigDecimal subTotal,
        BigDecimal discountTotal,
        BigDecimal taxableTotal,
        BigDecimal cgstTotal,
        BigDecimal sgstTotal,
        BigDecimal gstTotal,
        BigDecimal roundOff,
        BigDecimal grandTotal,
        boolean estimated,
        List<ItemResponse> items
) {
    public record ItemResponse(
            Long productId,
            String name,
            String localName,
            String skuCode,
            BigDecimal mrp,
            BigDecimal rate,
            Integer qty,
            BigDecimal discount,
            BigDecimal gstRate
    ) {}
}
