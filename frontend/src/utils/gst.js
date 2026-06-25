import { round2 } from './format'

export const GST_RATES = [0, 5, 12, 18, 28]

// Intra-state GST is split evenly into CGST + SGST.
export function calcLineItem({ rate, qty, mrp = 0, gstRate = 0 }) {
  const baseRate = mrp > rate ? mrp : rate
  const gross = round2(baseRate * qty)
  const taxable = round2(rate * qty)
  const discountAmt = round2(gross - taxable)
  const gstAmount = round2((taxable * gstRate) / 100)
  const cgst = round2(gstAmount / 2)
  const sgst = round2(gstAmount - cgst)
  const total = round2(taxable + gstAmount)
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
