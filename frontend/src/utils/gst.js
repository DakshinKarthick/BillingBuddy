import { round2 } from './format'

export const GST_RATES = [0, 5, 12, 18, 28]

// GST-INCLUSIVE model: `rate` is the all-in price the customer pays per unit (GST baked in),
// and `mrp` is the inclusive strike price. GST is reverse-calculated out of the inclusive
// amount, not added on top. Intra-state GST is split evenly into CGST + SGST.
// Keep in lockstep with GstCalculator.java on the backend.
export function calcLineItem({ rate, qty, mrp = 0, gstRate = 0 }) {
  const strike = mrp > rate ? mrp : rate
  const gross = round2(strike * qty)            // inclusive list amount
  const lineInclusive = round2(rate * qty)      // inclusive amount actually charged
  const discountAmt = round2(gross - lineInclusive)
  const taxable = round2((lineInclusive * 100) / (100 + gstRate))
  const gstAmount = round2(lineInclusive - taxable)
  const cgst = round2(gstAmount / 2)
  const sgst = round2(gstAmount - cgst)
  const total = lineInclusive
  return { gross, discountAmt, taxable, gstAmount, cgst, sgst, total }
}

export function calcInvoiceTotals(items) {
  const totals = items.reduce(
    (acc, item) => {
      const line = calcLineItem(item)
      acc.subTotal += line.gross
      acc.discountTotal += line.discountAmt
      acc.taxableTotal += line.taxable
      acc.cgstTotal += line.cgst
      acc.sgstTotal += line.sgst
      acc.gstTotal += line.gstAmount
      return acc
    },
    { subTotal: 0, discountTotal: 0, taxableTotal: 0, cgstTotal: 0, sgstTotal: 0, gstTotal: 0 }
  )

  const rawGrandTotal = totals.taxableTotal + totals.gstTotal
  const grandTotal = Math.round(rawGrandTotal)
  const roundOff = round2(grandTotal - rawGrandTotal)

  return {
    subTotal: round2(totals.subTotal),
    discountTotal: round2(totals.discountTotal),
    taxableTotal: round2(totals.taxableTotal),
    cgstTotal: round2(totals.cgstTotal),
    sgstTotal: round2(totals.sgstTotal),
    gstTotal: round2(totals.gstTotal),
    roundOff,
    grandTotal,
  }
}
