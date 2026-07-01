package com.dakshin.billingbuddy.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record CreateInvoiceRequest(
        @NotNull Long customerId,
        @NotNull String paymentMode,
        Instant date,
        Boolean estimated,
        @NotEmpty @Valid List<LineItemRequest> items
) {
    public record LineItemRequest(
            @NotNull Long productId,
            @NotNull @Min(1) Integer qty,
            BigDecimal rate
    ) {}
}
