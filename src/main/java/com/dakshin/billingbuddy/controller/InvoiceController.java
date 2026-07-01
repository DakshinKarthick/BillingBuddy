package com.dakshin.billingbuddy.controller;

import com.dakshin.billingbuddy.dto.CreateInvoiceRequest;
import com.dakshin.billingbuddy.dto.InvoiceResponse;
import com.dakshin.billingbuddy.dto.TodaySummaryResponse;
import com.dakshin.billingbuddy.service.InvoiceService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/invoices")
public class InvoiceController {

    private final InvoiceService invoiceService;

    public InvoiceController(InvoiceService invoiceService) {
        this.invoiceService = invoiceService;
    }

    @PostMapping
    public ResponseEntity<InvoiceResponse> create(
            @Valid @RequestBody CreateInvoiceRequest request,
            Authentication auth
    ) {
        InvoiceResponse invoice = invoiceService.create(request, auth.getName());
        return new ResponseEntity<>(invoice, HttpStatus.CREATED);
    }

    @GetMapping
    public List<InvoiceResponse> getAll(Authentication auth) {
        // CASHIER sees only their own invoices; ADMIN/MANAGER see all
        boolean isCashier = auth.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch("ROLE_CASHIER"::equals);

        if (isCashier) {
            return invoiceService.getByUser(auth.getName());
        }
        return invoiceService.getAll();
    }

    @GetMapping("/{id}")
    public InvoiceResponse getById(@PathVariable Long id) {
        return invoiceService.getById(id);
    }

    // Delete an estimated bill. Restricted to ADMIN/MANAGER by SecurityConfig; the service
    // further guarantees only estimated bills (never tax invoices) can be removed.
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        invoiceService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/today-summary")
    public TodaySummaryResponse todaySummary(
            @RequestParam(value = "userId", required = false) Long userId,
            Authentication auth
    ) {
        boolean isCashier = auth.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch("ROLE_CASHIER"::equals);

        // If a userId filter is provided or user is a cashier, filter by the current user
        boolean filterByUser = isCashier || userId != null;
        return invoiceService.getTodaySummary(auth.getName(), filterByUser);
    }
}
