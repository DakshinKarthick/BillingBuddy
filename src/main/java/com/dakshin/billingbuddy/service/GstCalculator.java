package com.dakshin.billingbuddy.service;

import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

/**
 * Server-side GST calculator — a direct port of frontend/src/utils/gst.js.
 * All money values use BigDecimal with HALF_UP rounding to 2 decimal places.
 */
@Service
public class GstCalculator {

    private static final int SCALE = 2;
    private static final RoundingMode RM = RoundingMode.HALF_UP;

    /**
     * Result of calculating a single line item.
     */
    public record LineResult(
            BigDecimal gross,
            BigDecimal discountAmt,
            BigDecimal taxable,
            BigDecimal gstAmount,
            BigDecimal cgst,
            BigDecimal sgst,
            BigDecimal total
    ) {}

    /**
     * Result of calculating invoice totals across all line items.
     */
    public record InvoiceTotals(
            BigDecimal subTotal,
            BigDecimal discountTotal,
            BigDecimal taxableTotal,
            BigDecimal cgstTotal,
            BigDecimal sgstTotal,
            BigDecimal gstTotal,
            BigDecimal roundOff,
            BigDecimal grandTotal
    ) {}

    /**
     * Calculate a single line item's GST breakdown — GST-INCLUSIVE model.
     *
     * <p>{@code rate} is the all-in price the customer actually pays per unit (GST already
     * baked in), and {@code mrp} is the inclusive strike/list price. The GST is reverse-
     * calculated out of the inclusive amount rather than added on top:
     * <pre>
     *   lineInclusive = rate * qty            // what the customer pays for this line
     *   gross         = max(mrp, rate) * qty  // inclusive list amount (before MRP markdown)
     *   discountAmt   = gross - lineInclusive // the MRP → rate markdown
     *   taxable       = lineInclusive * 100 / (100 + gst%)   // strip GST back out
     *   gstAmount     = lineInclusive - taxable
     *   total         = lineInclusive         // already inclusive, no GST added on top
     * </pre>
     */
    public LineResult calcLineItem(BigDecimal rate, int qty, BigDecimal mrp, BigDecimal gstRate) {
        BigDecimal gst = gstRate != null ? gstRate : BigDecimal.ZERO;
        BigDecimal qtyBd = BigDecimal.valueOf(qty);

        BigDecimal strike = (mrp != null && mrp.compareTo(rate) > 0) ? mrp : rate;
        BigDecimal gross = strike.multiply(qtyBd).setScale(SCALE, RM);
        BigDecimal lineInclusive = rate.multiply(qtyBd).setScale(SCALE, RM);
        BigDecimal discountAmt = gross.subtract(lineInclusive).setScale(SCALE, RM);

        BigDecimal divisor = BigDecimal.valueOf(100).add(gst);            // 100 + gst%
        BigDecimal taxable = lineInclusive.multiply(BigDecimal.valueOf(100))
                .divide(divisor, SCALE, RM);
        BigDecimal gstAmount = lineInclusive.subtract(taxable).setScale(SCALE, RM);
        BigDecimal cgst = gstAmount.divide(BigDecimal.valueOf(2), SCALE, RM);
        BigDecimal sgst = gstAmount.subtract(cgst); // avoid losing a paisa to double-rounding
        BigDecimal total = lineInclusive;

        return new LineResult(gross, discountAmt, taxable, gstAmount, cgst, sgst, total);
    }

    /**
     * Aggregate line results into invoice totals.
     * Grand total is rounded to the nearest rupee; the difference is stored as roundOff.
     */
    public InvoiceTotals calcInvoiceTotals(List<LineResult> lines) {
        BigDecimal subTotal = BigDecimal.ZERO;
        BigDecimal discountTotal = BigDecimal.ZERO;
        BigDecimal taxableTotal = BigDecimal.ZERO;
        BigDecimal cgstTotal = BigDecimal.ZERO;
        BigDecimal sgstTotal = BigDecimal.ZERO;
        BigDecimal gstTotal = BigDecimal.ZERO;

        for (LineResult line : lines) {
            subTotal = subTotal.add(line.gross());
            discountTotal = discountTotal.add(line.discountAmt());
            taxableTotal = taxableTotal.add(line.taxable());
            cgstTotal = cgstTotal.add(line.cgst());
            sgstTotal = sgstTotal.add(line.sgst());
            gstTotal = gstTotal.add(line.gstAmount());
        }

        subTotal = subTotal.setScale(SCALE, RM);
        discountTotal = discountTotal.setScale(SCALE, RM);
        taxableTotal = taxableTotal.setScale(SCALE, RM);
        cgstTotal = cgstTotal.setScale(SCALE, RM);
        sgstTotal = sgstTotal.setScale(SCALE, RM);
        gstTotal = gstTotal.setScale(SCALE, RM);

        BigDecimal rawGrandTotal = taxableTotal.add(gstTotal);
        BigDecimal grandTotal = rawGrandTotal.setScale(0, RoundingMode.HALF_UP);
        BigDecimal roundOff = grandTotal.subtract(rawGrandTotal).setScale(SCALE, RM);

        return new InvoiceTotals(subTotal, discountTotal, taxableTotal, cgstTotal, sgstTotal, gstTotal, roundOff, grandTotal);
    }
}
