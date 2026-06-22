package com.dakshin.billingbuddy.dto;

import java.math.BigDecimal;

public record TodaySummaryResponse(long count, BigDecimal total) {}
