import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import * as invoiceService from '../services/invoiceService'
import * as customerService from '../services/customerService'
import * as settingsService from '../services/settingsService'
import { calcLineItem } from '../utils/gst'
import { formatCurrency, formatDateTime } from '../utils/format'

export default function InvoiceView() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const isAutoPrint = searchParams.get('print') === 'true'

  const [invoice, setInvoice] = useState(null)
  const [settings, setSettings] = useState(null)
  const [customer, setCustomer] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchData() {
      try {
        const [inv, sets] = await Promise.all([
          invoiceService.getById(id),
          settingsService.getSettings()
        ])
        setInvoice(inv)
        setSettings(sets)
        
        if (inv && inv.customerId) {
          const cust = await customerService.getById(inv.customerId)
          setCustomer(cust)
        }
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [id])

  useEffect(() => {
    if (isAutoPrint && invoice && settings && !loading) {
      // Respect the store's "auto-print" setting; if off, the cashier prints manually.
      if (settings.autoPrint === false) return
      // After the print dialog closes (printed or cancelled), return to billing
      // so the cashier is ready for the next customer.
      const onAfterPrint = () => navigate('/billing')
      window.addEventListener('afterprint', onAfterPrint)
      // Small timeout to allow images/fonts to load before printing.
      const timer = setTimeout(() => window.print(), 300)
      return () => {
        clearTimeout(timer)
        window.removeEventListener('afterprint', onAfterPrint)
      }
    }
  }, [isAutoPrint, invoice, settings, loading, navigate])

  if (loading) {
    return <div className="card card-pad">Loading invoice...</div>
  }

  if (!invoice) {
    return (
      <div className="card card-pad">
        <h2>Invoice not found</h2>
        <Link to="/invoices" className="btn btn-primary">
          Back to Invoices
        </Link>
      </div>
    )
  }

  return (
    <div>
      <div className="toolbar no-print">
        <Link to="/billing" className="btn">
          ← New Bill
        </Link>
        <Link to="/invoices" className="btn">
          Invoices
        </Link>
        <button className="btn btn-primary" onClick={() => window.print()}>
          Print Bill
        </button>
      </div>

      <div className="invoice-sheet">
        <div className="invoice-sheet-header">
          <div>
            <h2>{settings?.companyName}</h2>
            <p className="hint-text">{settings?.address}</p>
            <p className="hint-text">Phone: {settings?.phone}</p>
            <p className="hint-text">GSTIN: {settings?.gstNumber}</p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <h3>TAX INVOICE</h3>
            <p className="hint-text">#{invoice.invoiceNumber}</p>
            <p className="hint-text">{formatDateTime(invoice.date)}</p>
          </div>
        </div>

        <div className="invoice-meta">
          <div>
            <strong>Billed To</strong>
            <p>{customer?.name || 'Walk-in Customer'}</p>
            {customer?.phone && <p className="hint-text">{customer.phone}</p>}
            {customer?.address && <p className="hint-text">{customer.address}</p>}
            {customer?.gstNumber && <p className="hint-text">GSTIN: {customer.gstNumber}</p>}
          </div>
          <div style={{ textAlign: 'right' }}>
            <strong>Payment Mode</strong>
            <p>{invoice.paymentMode}</p>
            <p className="hint-text">Billed by: {invoice.createdByName}</p>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Item</th>
              <th className="text-right">MRP</th>
              <th className="text-right">Rate</th>
              <th className="text-right">Qty</th>
              <th className="text-right">Discount</th>
              <th className="text-right">GST%</th>
              <th className="text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((item, idx) => {
              const line = calcLineItem(item)
              return (
                <tr key={idx}>
                  <td>{idx + 1}</td>
                  <td>{item.name}</td>
                  <td className="text-right">{formatCurrency(item.mrp)}</td>
                  <td className="text-right">{formatCurrency(item.rate)}</td>
                  <td className="text-right">{item.qty}</td>
                  <td className="text-right">{formatCurrency(item.discount)}</td>
                  <td className="text-right">{item.gstRate}%</td>
                  <td className="text-right">{formatCurrency(line.total)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>

        <div className="invoice-totals">
          <div className="summary-row">
            <span>Subtotal</span>
            <span>{formatCurrency(invoice.subTotal)}</span>
          </div>
          <div className="summary-row">
            <span>Discount</span>
            <span>- {formatCurrency(invoice.discountTotal)}</span>
          </div>
          <div className="summary-row">
            <span>Taxable Value</span>
            <span>{formatCurrency(invoice.taxableTotal)}</span>
          </div>
          <div className="summary-row">
            <span>CGST</span>
            <span>{formatCurrency(invoice.cgstTotal)}</span>
          </div>
          <div className="summary-row">
            <span>SGST</span>
            <span>{formatCurrency(invoice.sgstTotal)}</span>
          </div>
          <div className="summary-row">
            <span>Round Off</span>
            <span>{formatCurrency(invoice.roundOff)}</span>
          </div>
          <div className="summary-row grand">
            <span>Grand Total</span>
            <span>{formatCurrency(invoice.grandTotal)}</span>
          </div>
        </div>

        <p className="hint-text" style={{ marginTop: 30, textAlign: 'center', whiteSpace: 'pre-line' }}>
          {settings?.invoiceFooter || 'Thank you for shopping with us!'}
        </p>
      </div>
    </div>
  )
}
