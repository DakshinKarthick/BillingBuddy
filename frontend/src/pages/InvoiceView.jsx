import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import * as invoiceService from '../services/invoiceService'
import * as customerService from '../services/customerService'
import * as settingsService from '../services/settingsService'
import { calcLineItem } from '../utils/gst'
import { formatCurrency, formatDateTime } from '../utils/format'
import { useLanguage } from '../context/LanguageContext'

/** Convert a number to Indian words for "Amount in Words" on the invoice. */
function toIndianWords(n) {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen',
    'Eighteen', 'Nineteen']
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

  function twoDigits(num) {
    if (num < 20) return ones[num]
    return (tens[Math.floor(num / 10)] + (num % 10 ? ' ' + ones[num % 10] : '')).trim()
  }
  function threeDigits(num) {
    if (num === 0) return ''
    if (num < 100) return twoDigits(num)
    return ones[Math.floor(num / 100)] + ' Hundred' + (num % 100 ? ' ' + twoDigits(num % 100) : '')
  }

  const rupees = Math.floor(n)
  const paise = Math.round((n - rupees) * 100)
  if (rupees === 0 && paise === 0) return 'Zero Rupees Only'

  const parts = []
  if (rupees >= 10000000) parts.push(threeDigits(Math.floor(rupees / 10000000)) + ' Crore')
  if (rupees % 10000000 >= 100000) parts.push(threeDigits(Math.floor((rupees % 10000000) / 100000)) + ' Lakh')
  if (rupees % 100000 >= 1000) parts.push(threeDigits(Math.floor((rupees % 100000) / 1000)) + ' Thousand')
  if (rupees % 1000 > 0) parts.push(threeDigits(rupees % 1000))

  let result = 'Rupees ' + parts.join(' ')
  if (paise > 0) result += ' and ' + twoDigits(paise) + ' Paise'
  return result + ' Only'
}

/** GST summary grouped by rate (for Rule 46 / HSN-wise table at bottom). */
function buildGstSummary(items) {
  const map = {}
  items.forEach((item) => {
    const rate = item.gstRate || 0
    const line = calcLineItem(item)
    if (!map[rate]) map[rate] = { taxable: 0, cgst: 0, sgst: 0 }
    map[rate].taxable += line.taxable
    map[rate].cgst += line.cgst
    map[rate].sgst += line.sgst
  })
  return Object.entries(map)
    .filter(([rate]) => Number(rate) > 0)
    .map(([rate, v]) => ({ rate: Number(rate), ...v }))
    .sort((a, b) => a.rate - b.rate)
}

export default function InvoiceView() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const isAutoPrint = searchParams.get('print') === 'true'
  const isSimplePrint = searchParams.get('simple') === 'true'
  const { useLocalLang } = useLanguage()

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
      const onAfterPrint = () => navigate('/billing')
      window.addEventListener('afterprint', onAfterPrint)
      const timer = setTimeout(() => window.print(), 300)
      return () => {
        clearTimeout(timer)
        window.removeEventListener('afterprint', onAfterPrint)
      }
    }
  }, [isAutoPrint, invoice, settings, loading, navigate])

  if (loading) return <div className="card card-pad">Loading invoice...</div>

  if (!invoice) {
    return (
      <div className="card card-pad">
        <h2>Invoice not found</h2>
        <Link to="/invoices" className="btn btn-primary">Back to Invoices</Link>
      </div>
    )
  }

  const gstSummary = buildGstSummary(invoice.items || [])
  const isEstimate = !!invoice.estimated

  return (
    <div>
      <div className="toolbar no-print">
        <Link to="/billing" className="btn">← New Bill</Link>
        <Link to="/invoices" className="btn">Invoices</Link>
        <button className="btn btn-primary" onClick={() => window.print()}>
          Print Bill
        </button>
      </div>

      <div className={`invoice-sheet ${isSimplePrint ? 'simple-print' : ''}`}>
        {/* ── Top Header (e.g., Deity Invocation) ── */}
        {((useLocalLang && settings?.localInvoiceTopHeader) || (!useLocalLang && settings?.invoiceTopHeader) || settings?.invoiceTopHeader) && (
          <div style={{ textAlign: 'center', fontWeight: 'bold', marginBottom: '10px', fontSize: '13px' }}>
            {useLocalLang && settings?.localInvoiceTopHeader ? settings.localInvoiceTopHeader : settings?.invoiceTopHeader}
          </div>
        )}

        {/* ── Supplier header ── */}
        <div className="invoice-sheet-header">
          <div>
            <h2>{useLocalLang && settings?.localCompanyName ? settings.localCompanyName : settings?.companyName}</h2>
            <p className="hint-text">{useLocalLang && settings?.localAddress ? settings.localAddress : settings?.address}</p>
            {settings?.phone && <p className="hint-text">Ph: {settings.phone}</p>}
            <p className="hint-text">GSTIN: {settings?.gstNumber}</p>
          </div>
          <div style={{ textAlign: 'right' }}>
            {isEstimate ? (
              <>
                <h3>ESTIMATED BILL</h3>
                <p className="hint-text">#{invoice.invoiceNumber}</p>
                <p className="hint-text">{formatDateTime(invoice.date)}</p>
              </>
            ) : !isSimplePrint ? (
              <>
                <h3>TAX INVOICE</h3>
                <p className="hint-text">#{invoice.invoiceNumber}</p>
                <p className="hint-text">{formatDateTime(invoice.date)}</p>
              </>
            ) : (
              <h3>BILL</h3>
            )}
          </div>
        </div>

        {/* ── Bill-to / payment meta ── */}
        {!isSimplePrint && (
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
              <p className="hint-text" style={{ marginTop: 4 }}>
                Place of Supply: {settings?.placeOfSupply || 'Tamil Nadu (33)'}
              </p>
            </div>
          </div>
        )}

        {/* ── Line items — now with HSN and UOM (Rule 46) ── */}
        <table>
          <thead>
            <tr>
              <th className="hide-on-print">#</th>
              <th>{useLocalLang && settings?.localColItem ? settings.localColItem : 'Item'}</th>
              {!isSimplePrint && <th className="hide-on-print">HSN</th>}
              {!isSimplePrint && <th className="text-right hide-on-print">UOM</th>}
              <th className="text-right">{useLocalLang && settings?.localColRate ? settings.localColRate : 'Rate'}</th>
              <th className="text-right">{useLocalLang && settings?.localColQty ? settings.localColQty : 'Qty'}</th>
              {!isSimplePrint && <th className="text-right hide-on-print">Disc</th>}
              {!isSimplePrint && <th className="text-right hide-on-print">GST%</th>}
              <th className="text-right">{useLocalLang && settings?.localColAmount ? settings.localColAmount : 'Amount'}</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((item, idx) => {
              const line = calcLineItem(item)
              return (
                <tr key={idx}>
                  <td className="hide-on-print">{idx + 1}</td>
                  <td>
                    <div>{useLocalLang && item.localName ? item.localName : item.name}</div>
                    {!isSimplePrint && (
                       <div className="show-on-print-only" style={{ fontSize: '9px', color: '#000', marginTop: '2px', display: 'none' }}>
                         HSN: {item.hsnCode || '—'} | GST: {item.gstRate}% {item.discount ? `| Disc: ${formatCurrency(item.discount)}` : ''}
                       </div>
                    )}
                  </td>
                  {!isSimplePrint && <td className="hide-on-print">{item.hsnCode || '—'}</td>}
                  {!isSimplePrint && <td className="text-right hide-on-print">{item.unitMeasure || 'PCS'}</td>}
                  <td className="text-right">{formatCurrency(item.rate)}</td>
                  <td className="text-right">
                    {item.qty}
                    <span className="show-on-print-only" style={{ fontSize: '9px', marginLeft: '2px', display: 'none' }}>{item.unitMeasure || 'PCS'}</span>
                  </td>
                  {!isSimplePrint && <td className="text-right hide-on-print">{item.discount ? formatCurrency(item.discount) : '—'}</td>}
                  {!isSimplePrint && <td className="text-right hide-on-print">{item.gstRate}%</td>}
                  <td className="text-right">{formatCurrency(line.total)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>

        {/* ── Totals + GST rate-wise summary (Rule 46) ── */}
        <div style={{ display: 'flex', gap: 24, justifyContent: 'space-between', marginTop: 12, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          {!isSimplePrint && gstSummary.length > 0 && (
            <div style={{ flex: 1, minWidth: 260 }}>
              <table style={{ fontSize: 12 }}>
                <thead>
                  <tr>
                    <th>GST Rate</th>
                    <th className="text-right">Taxable</th>
                    <th className="text-right">CGST%</th>
                    <th className="text-right">CGST Amt</th>
                    <th className="text-right">SGST%</th>
                    <th className="text-right">SGST Amt</th>
                  </tr>
                </thead>
                <tbody>
                  {gstSummary.map((row) => (
                    <tr key={row.rate}>
                      <td>{row.rate}%</td>
                      <td className="text-right">{formatCurrency(row.taxable)}</td>
                      <td className="text-right">{row.rate / 2}%</td>
                      <td className="text-right">{formatCurrency(row.cgst)}</td>
                      <td className="text-right">{row.rate / 2}%</td>
                      <td className="text-right">{formatCurrency(row.sgst)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {isSimplePrint && <div style={{ flex: 1 }}></div>}

          <div className="invoice-totals">
            {!isSimplePrint && (
              <>
                <div className="summary-row">
                  <span>Sub Total</span>
                  <span>{formatCurrency(invoice.subTotal)}</span>
                </div>
                {invoice.discountTotal > 0 && (
                  <div className="summary-row">
                    <span>Discount</span>
                    <span>- {formatCurrency(invoice.discountTotal)}</span>
                  </div>
                )}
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
                {invoice.roundOff !== 0 && (
                  <div className="summary-row">
                    <span>Round Off</span>
                    <span>{invoice.roundOff > 0 ? '+' : ''}{formatCurrency(invoice.roundOff)}</span>
                  </div>
                )}
              </>
            )}
            <div className="summary-row grand">
              <span>{isSimplePrint ? 'Total' : 'Grand Total'}</span>
              <span>{formatCurrency(invoice.grandTotal)}</span>
            </div>
          </div>
        </div>

        {/* ── Amount in words + mandatory declarations ── */}
        <div style={{ marginTop: 14, fontSize: 13, borderTop: '1px solid #eee', paddingTop: 10 }}>
          <p><strong>Amount in Words:</strong> {toIndianWords(invoice.grandTotal)}</p>
          {!isSimplePrint && <p className="hint-text" style={{ marginTop: 6 }}>Reverse Charge Applicable: No</p>}
        </div>

        {/* ── Footer ── */}
        <p className="hint-text" style={{ marginTop: 16, textAlign: 'center', whiteSpace: 'pre-line', borderTop: '1px dashed #ccc', paddingTop: 10 }}>
          {useLocalLang && settings?.localInvoiceFooter ? settings.localInvoiceFooter : (settings?.invoiceFooter || 'Thank you for shopping with us!')}
        </p>
      </div>
    </div>
  )
}
