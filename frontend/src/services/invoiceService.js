import { db } from './db'
import { calcInvoiceTotals } from '../utils/gst'

function buildInvoiceNumber(settings) {
  const seq = String(settings.nextInvoiceSeq).padStart(5, '0')
  return `${settings.invoicePrefix}-${seq}`
}

export function getAll() {
  return db.readDb().invoices.slice().sort((a, b) => new Date(b.date) - new Date(a.date))
}

export function getByUser(userId) {
  return getAll().filter((inv) => inv.createdBy === userId)
}

export function getById(id) {
  return db.readDb().invoices.find((inv) => inv.id === Number(id))
}

export function create({ customerId, items, paymentMode }, user) {
  if (!items.length) throw new Error('Add at least one product to the bill')

  const data = db.readDb()
  const totals = calcInvoiceTotals(items)
  const invoiceNumber = buildInvoiceNumber(data.settings)

  const lineItems = items.map((item) => {
    const product = data.products.find((p) => p.id === item.productId)
    return {
      productId: item.productId,
      name: product?.name || item.name,
      skuCode: product?.skuCode,
      mrp: item.mrp,
      rate: item.rate,
      qty: item.qty,
      discount: item.discount,
      gstRate: item.gstRate,
    }
  })

  const invoice = {
    id: db.nextId(data.invoices),
    invoiceNumber,
    date: new Date().toISOString(),
    customerId,
    items: lineItems,
    paymentMode,
    createdBy: user.id,
    createdByName: user.fullName,
    ...totals,
  }

  data.invoices.push(invoice)
  data.settings.nextInvoiceSeq += 1
  lineItems.forEach((item) => {
    const product = data.products.find((p) => p.id === item.productId)
    if (product) product.currentStock = (product.currentStock || 0) - item.qty
  })

  db.writeDb(data)
  return invoice
}

export function getTodaysSummary(userId = null) {
  const all = userId ? getByUser(userId) : getAll()
  const today = new Date().toDateString()
  const todays = all.filter((inv) => new Date(inv.date).toDateString() === today)
  return {
    count: todays.length,
    total: todays.reduce((sum, inv) => sum + inv.grandTotal, 0),
  }
}

export function getInRange(fromIso, toIso) {
  const from = new Date(fromIso).setHours(0, 0, 0, 0)
  const to = new Date(toIso).setHours(23, 59, 59, 999)
  return getAll().filter((inv) => {
    const t = new Date(inv.date).getTime()
    return t >= from && t <= to
  })
}

export function getGstSummary(fromIso, toIso) {
  const invoices = getInRange(fromIso, toIso)
  const byRate = {}

  invoices.forEach((inv) => {
    inv.items.forEach((item) => {
      const gross = item.rate * item.qty
      const discount = Math.min(item.discount || 0, gross)
      const taxable = gross - discount
      const gstAmount = (taxable * item.gstRate) / 100
      const key = item.gstRate
      if (!byRate[key]) byRate[key] = { gstRate: key, taxableValue: 0, cgst: 0, sgst: 0, totalTax: 0 }
      byRate[key].taxableValue += taxable
      byRate[key].cgst += gstAmount / 2
      byRate[key].sgst += gstAmount / 2
      byRate[key].totalTax += gstAmount
    })
  })

  return {
    invoiceCount: invoices.length,
    totalSales: invoices.reduce((sum, inv) => sum + inv.grandTotal, 0),
    totalTax: invoices.reduce((sum, inv) => sum + inv.gstTotal, 0),
    rateBreakup: Object.values(byRate).sort((a, b) => a.gstRate - b.gstRate),
  }
}
