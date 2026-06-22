package com.dakshin.billingbuddy.controller;

import com.dakshin.billingbuddy.dto.GstSummaryResponse;
import com.dakshin.billingbuddy.service.InvoiceService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/reports")
public class ReportController {

    private final InvoiceService invoiceService;

    public ReportController(InvoiceService invoiceService) {
        this.invoiceService = invoiceService;
    }

    @GetMapping("/gst-summary")
    public GstSummaryResponse gstSummary(
            @RequestParam("from") String from,
            @RequestParam("to") String to
    ) {
        return invoiceService.getGstSummary(from, to);
    }
}
