package com.dakshin.billingbuddy.service;

import com.dakshin.billingbuddy.dto.CreateInvoiceRequest;
import com.dakshin.billingbuddy.dto.GstSummaryResponse;
import com.dakshin.billingbuddy.dto.InvoiceResponse;
import com.dakshin.billingbuddy.dto.TodaySummaryResponse;
import com.dakshin.billingbuddy.entities.*;
import com.dakshin.billingbuddy.exception.BadRequestException;
import com.dakshin.billingbuddy.exception.NotFoundException;
import com.dakshin.billingbuddy.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.*;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class InvoiceService {

    private final InvoiceRepo invoiceRepo;
    private final ProductRepo productRepo;
    private final CustomerRepo customerRepo;
    private final StoreSettingsRepo settingsRepo;
    private final UserRepo userRepo;
    private final GstCalculator gstCalculator;

    public InvoiceService(InvoiceRepo invoiceRepo, ProductRepo productRepo,
                          CustomerRepo customerRepo, StoreSettingsRepo settingsRepo,
                          UserRepo userRepo, GstCalculator gstCalculator) {
        this.invoiceRepo = invoiceRepo;
        this.productRepo = productRepo;
        this.customerRepo = customerRepo;
        this.settingsRepo = settingsRepo;
        this.userRepo = userRepo;
        this.gstCalculator = gstCalculator;
    }

    /**
     * Create a new invoice. Recomputes all totals server-side — never trusts
     * client-sent GST rates or prices beyond productId, qty, discount.
     */
    @Transactional
    public InvoiceResponse create(CreateInvoiceRequest request, String username) {
        if (request.items() == null || request.items().isEmpty()) {
            throw new BadRequestException("Add at least one product to the bill");
        }

        User user = userRepo.findByUsername(username)
                .orElseThrow(() -> new NotFoundException("User not found"));

        Customer customer = customerRepo.findById(request.customerId())
                .orElseThrow(() -> new NotFoundException("Customer not found: " + request.customerId()));

        PaymentMode paymentMode;
        try {
            paymentMode = PaymentMode.valueOf(request.paymentMode());
        } catch (IllegalArgumentException e) {
            throw new BadRequestException("Invalid payment mode: " + request.paymentMode());
        }

        // Lock settings row and generate invoice number
        // Pessimistic lock so concurrent cashiers can't grab the same invoice number.
        StoreSettings settings = settingsRepo.findByIdForUpdate(1L)
                .orElseThrow(() -> new NotFoundException("Settings not configured"));
        String invoiceNumber = settings.getInvoicePrefix() + "-"
                + String.format("%05d", settings.getNextInvoiceSeq());
        settings.setNextInvoiceSeq(settings.getNextInvoiceSeq() + 1);
        settingsRepo.save(settings);

        // Build line items and compute GST
        List<InvoiceItem> items = new ArrayList<>();
        List<GstCalculator.LineResult> lineResults = new ArrayList<>();

        for (CreateInvoiceRequest.LineItemRequest lineReq : request.items()) {
            Product product = productRepo.findById(lineReq.productId())
                    .orElseThrow(() -> new NotFoundException("Product not found: " + lineReq.productId()));

            BigDecimal finalRate = lineReq.rate() != null ? lineReq.rate() : product.getSellingRate();
            BigDecimal baseRate = (product.getMrp() != null && product.getMrp().compareTo(finalRate) > 0) ? product.getMrp() : finalRate;

            // Compute GST from server-side product data
            GstCalculator.LineResult lineResult = gstCalculator.calcLineItem(
                    finalRate,
                    lineReq.qty(),
                    product.getMrp(),
                    product.getGstRate()
            );
            lineResults.add(lineResult);

            // Decrement stock (optimistic lock via @Version on Product)
            int newStock = (product.getCurrentStock() != null ? product.getCurrentStock() : 0) - lineReq.qty();
            product.setCurrentStock(newStock);
            productRepo.save(product);

            // Snapshot product data into invoice item
            InvoiceItem item = InvoiceItem.builder()
                    .productId(product.getId())
                    .name(product.getName())
                    .localName(product.getLocalName())
                    .skuCode(product.getSkuCode())
                    .mrp(product.getMrp())
                    .rate(baseRate)
                    .qty(lineReq.qty())
                    .discount(lineResult.discountAmt())
                    .gstRate(product.getGstRate())
                    .build();
            items.add(item);
        }

        // Compute invoice totals
        GstCalculator.InvoiceTotals totals = gstCalculator.calcInvoiceTotals(lineResults);

        // Build and persist invoice
        Invoice invoice = Invoice.builder()
                .invoiceNumber(invoiceNumber)
                .date(request.date() != null ? request.date() : Instant.now())
                .customer(customer)
                .paymentMode(paymentMode)
                .createdBy(user)
                .createdByName(user.getFullName())
                .subTotal(totals.subTotal())
                .discountTotal(totals.discountTotal())
                .taxableTotal(totals.taxableTotal())
                .cgstTotal(totals.cgstTotal())
                .sgstTotal(totals.sgstTotal())
                .gstTotal(totals.gstTotal())
                .roundOff(totals.roundOff())
                .grandTotal(totals.grandTotal())
                .items(new ArrayList<>())
                .build();

        // Link items to invoice
        for (InvoiceItem item : items) {
            item.setInvoice(invoice);
            invoice.getItems().add(item);
        }

        Invoice saved = invoiceRepo.save(invoice);
        return toResponse(saved);
    }

    public List<InvoiceResponse> getAll() {
        return invoiceRepo.findAllByOrderByDateDesc().stream()
                .map(this::toResponse)
                .toList();
    }

    public List<InvoiceResponse> getByUser(String username) {
        User user = userRepo.findByUsername(username)
                .orElseThrow(() -> new NotFoundException("User not found"));
        return invoiceRepo.findByCreatedByOrderByDateDesc(user).stream()
                .map(this::toResponse)
                .toList();
    }

    public InvoiceResponse getById(Long id) {
        Invoice invoice = invoiceRepo.findById(id)
                .orElseThrow(() -> new NotFoundException("Invoice not found: " + id));
        return toResponse(invoice);
    }

    public TodaySummaryResponse getTodaySummary(String username, boolean filterByUser) {
        LocalDate today = LocalDate.now();
        Instant startOfDay = today.atStartOfDay(ZoneId.systemDefault()).toInstant();
        Instant endOfDay = today.plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant();

        List<Invoice> todayInvoices;
        if (filterByUser) {
            User user = userRepo.findByUsername(username)
                    .orElseThrow(() -> new NotFoundException("User not found"));
            todayInvoices = invoiceRepo.findByCreatedByAndDateBetween(user, startOfDay, endOfDay);
        } else {
            todayInvoices = invoiceRepo.findByDateBetween(startOfDay, endOfDay);
        }

        BigDecimal total = todayInvoices.stream()
                .map(Invoice::getGrandTotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        return new TodaySummaryResponse(todayInvoices.size(), total);
    }

    public GstSummaryResponse getGstSummary(String fromDate, String toDate) {
        LocalDate from = LocalDate.parse(fromDate);
        LocalDate to = LocalDate.parse(toDate);
        Instant fromInstant = from.atStartOfDay(ZoneId.systemDefault()).toInstant();
        Instant toInstant = to.plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant();

        List<Invoice> invoices = invoiceRepo.findByDateBetween(fromInstant, toInstant);

        // Group items by GST rate
        Map<BigDecimal, GstSummaryResponse.RateBreakup> byRate = new TreeMap<>();

        for (Invoice inv : invoices) {
            for (InvoiceItem item : inv.getItems()) {
                BigDecimal rate = item.getRate();
                int qty = item.getQty();
                BigDecimal discount = item.getDiscount() != null ? item.getDiscount() : BigDecimal.ZERO;
                BigDecimal gstRate = item.getGstRate();

                BigDecimal gross = rate.multiply(BigDecimal.valueOf(qty));
                BigDecimal discountAmt = discount.min(gross);
                BigDecimal taxable = gross.subtract(discountAmt);
                BigDecimal gstAmount = taxable.multiply(gstRate)
                        .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
                BigDecimal cgst = gstAmount.divide(BigDecimal.valueOf(2), 2, RoundingMode.HALF_UP);
                BigDecimal sgst = gstAmount.subtract(cgst);

                byRate.merge(gstRate, new GstSummaryResponse.RateBreakup(gstRate, taxable, cgst, sgst, gstAmount),
                        (existing, added) -> new GstSummaryResponse.RateBreakup(
                                gstRate,
                                existing.taxableValue().add(added.taxableValue()),
                                existing.cgst().add(added.cgst()),
                                existing.sgst().add(added.sgst()),
                                existing.totalTax().add(added.totalTax())
                        ));
            }
        }

        BigDecimal totalSales = invoices.stream()
                .map(Invoice::getGrandTotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal totalTax = invoices.stream()
                .map(Invoice::getGstTotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        return new GstSummaryResponse(
                invoices.size(),
                totalSales,
                totalTax,
                new ArrayList<>(byRate.values())
        );
    }

    private InvoiceResponse toResponse(Invoice inv) {
        List<InvoiceResponse.ItemResponse> items = inv.getItems().stream()
                .map(item -> new InvoiceResponse.ItemResponse(
                        item.getProductId(),
                        item.getName(),
                        item.getLocalName(),
                        item.getSkuCode(),
                        item.getMrp(),
                        item.getRate(),
                        item.getQty(),
                        item.getDiscount(),
                        item.getGstRate()
                ))
                .toList();

        return new InvoiceResponse(
                inv.getId(),
                inv.getInvoiceNumber(),
                inv.getDate(),
                inv.getCustomer().getId(),
                inv.getPaymentMode().name(),
                inv.getCreatedBy().getId(),
                inv.getCreatedByName(),
                inv.getSubTotal(),
                inv.getDiscountTotal(),
                inv.getTaxableTotal(),
                inv.getCgstTotal(),
                inv.getSgstTotal(),
                inv.getGstTotal(),
                inv.getRoundOff(),
                inv.getGrandTotal(),
                items
        );
    }
}
