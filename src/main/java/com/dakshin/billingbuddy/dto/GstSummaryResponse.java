package com.dakshin.billingbuddy.dto;

import java.math.BigDecimal;
import java.util.List;

public record GstSummaryResponse(
        long invoiceCount,
        BigDecimal totalSales,
        BigDecimal totalTax,
        List<RateBreakup> rateBreakup
) {
    public record RateBreakup(
            BigDecimal gstRate,
            BigDecimal taxableValue,
            BigDecimal cgst,
            BigDecimal sgst,
            BigDecimal totalTax
    ) {}
}
