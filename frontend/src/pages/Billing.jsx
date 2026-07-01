import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import * as productService from '../services/productService'
import * as customerService from '../services/customerService'
import * as invoiceService from '../services/invoiceService'
import * as settingsService from '../services/settingsService'
import { calcLineItem, calcInvoiceTotals } from '../utils/gst'
import { formatCurrency } from '../utils/format'
import { useLanguage } from '../context/LanguageContext'

const PAYMENT_MODES = ['CASH', 'CARD', 'UPI', 'CREDIT']

// Today's local date as YYYY-MM-DD, for the <input type="date"> value.
const todayStr = () => new Date().toLocaleDateString('en-CA')

// Combine a picked YYYY-MM-DD with the current local time → ISO instant for the bill.
function billDateToIso(dateStr) {
  const now = new Date()
  const d = new Date(`${dateStr}T00:00:00`)
  d.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), 0)
  return d.toISOString()
}

export default function Billing() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const { useLocalLang } = useLanguage()
  const navigate = useNavigate()

  const [customers, setCustomers] = useState([])

  useEffect(() => {
    customerService.getAll().then(setCustomers).catch(console.error)
  }, [])
  const [customerId, setCustomerId] = useState(1)
  const [paymentMode, setPaymentMode] = useState('CASH')
  const [billDate, setBillDate] = useState(todayStr)
  const [query, setQuery] = useState('')
  const [cart, setCart] = useState([])
  const [saving, setSaving] = useState(false)
  const [shortcutsEnabled, setShortcutsEnabled] = useState(true)
  const [highlightedIndex, setHighlightedIndex] = useState(0)
  const [printWithoutTax, setPrintWithoutTax] = useState(true)
  const [estimated, setEstimated] = useState(true)
  const searchRef = useRef(null)

  useEffect(() => {
    settingsService.getSettings()
      .then((s) => setShortcutsEnabled(s.keyboardShortcutsEnabled !== false))
      .catch(() => {})
  }, [])

  const [suggestions, setSuggestions] = useState([])
  const totals = useMemo(() => calcInvoiceTotals(cart), [cart])

  useEffect(() => {
    if (!query.trim()) {
      setSuggestions([])
      return
    }
    let cancelled = false
    productService.search(query).then((results) => {
      if (!cancelled) setSuggestions(results)
    })
    return () => {
      cancelled = true
    }
  }, [query])

  const addToCart = (product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id)
      if (existing) {
        return prev.map((item) => (item.productId === product.id ? { ...item, qty: item.qty + 1 } : item))
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          localName: product.localName,
          mrp: product.mrp,
          rate: product.sellingRate,
          wholesaleRate: product.wholesaleRate,
          qty: 1,
          gstRate: product.gstRate,
          currentStock: product.currentStock,
        },
      ]
    })
    setQuery('')
    
    // Automatically focus the rate input of the added product
    setTimeout(() => {
      const rateInput = document.getElementById(`rate-input-${product.id}`)
      if (rateInput) {
        rateInput.focus()
        rateInput.select()
      }
    }, 50)
  }

  const updateCartLine = (productId, patch) => {
    setCart((prev) => prev.map((item) => (item.productId === productId ? { ...item, ...patch } : item)))
  }

  const removeFromCart = (productId) => {
    setCart((prev) => prev.filter((item) => item.productId !== productId))
  }

  const clearBill = () => {
    setCart([])
    setCustomerId(1)
    setPaymentMode('CASH')
    setQuery('')
    setBillDate(todayStr())
  }

  const saveBill = async () => {
    if (!cart.length) {
      showToast('Add at least one product to the bill', 'error')
      return
    }
    setSaving(true)
    try {
      const invoice = await invoiceService.create({ customerId, items: cart, paymentMode, date: billDateToIso(billDate), estimated })
      showToast(`Bill ${invoice.invoiceNumber} saved`, 'success')
      clearBill()
      // window.open('_blank') is blocked in the Tauri webview, so navigate in-app to
      // the printable invoice; it auto-prints, then returns here for the next bill.
      navigate(`/invoices/${invoice.id}?print=true&simple=${printWithoutTax}`)
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  // Search box: ↓/↑ move the highlight, Enter adds it (also handles barcode-scanner
  // "type code + Enter"), Esc clears.
  const onSearchKeyDown = (e) => {
    if (!shortcutsEnabled || !suggestions.length) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlightedIndex((i) => {
        const next = Math.min(i + 1, suggestions.length - 1);
        document.getElementById(`suggestion-${next}`)?.scrollIntoView({ block: 'nearest' });
        return next;
      })
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlightedIndex((i) => {
        const next = Math.max(i - 1, 0);
        document.getElementById(`suggestion-${next}`)?.scrollIntoView({ block: 'nearest' });
        return next;
      })
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const p = suggestions[highlightedIndex] || suggestions[0]
      if (p) addToCart(p)
    } else if (e.key === 'Escape') {
      setQuery('')
    }
  }

  useEffect(() => {
    if (!shortcutsEnabled) return
    const handler = (e) => {
      if (e.ctrlKey && e.key.toLowerCase() === 's') {
        e.preventDefault()
        saveBill()
      } else if (e.ctrlKey && e.key.toLowerCase() === 'n') {
        e.preventDefault()
        clearBill()
      } else if (e.key === 'F2' || e.key === 'Alt') {
        e.preventDefault()
        searchRef.current?.focus()
      } else if (e.key === 'F9') {
        e.preventDefault()
        saveBill()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  })

  return (
    <div>
      <div className="billing-header">
        <div className="form-row" style={{ marginBottom: 0 }}>
          <label>Customer</label>
          <select value={customerId} onChange={(e) => setCustomerId(Number(e.target.value))}>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="form-row" style={{ marginBottom: 0 }}>
          <label>Payment Mode</label>
          <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)}>
            {PAYMENT_MODES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <div className="form-row" style={{ marginBottom: 0 }}>
          <label>Bill Date</label>
          <input type="date" value={billDate} onChange={(e) => setBillDate(e.target.value)} />
        </div>
      </div>

      <div className="billing-grid">
        <div>
          <div className="product-search-box" style={{ marginBottom: 12 }}>
            <input
              ref={searchRef}
              type="text"
              placeholder="Search product by name, SKU or barcode..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setHighlightedIndex(0)
              }}
              onKeyDown={onSearchKeyDown}
              autoFocus
            />
            {suggestions.length > 0 && (
              <div className="search-suggestions">
                {suggestions.map((p, idx) => (
                  <div
                    id={`suggestion-${idx}`}
                    key={p.id}
                    className="search-suggestion-item"
                    style={idx === highlightedIndex ? { background: '#e8f0fe' } : undefined}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => addToCart(p)}
                  >
                    <span>
                      {useLocalLang && p.localName ? p.localName : p.name} <span className="hint-text">({p.skuCode})</span>
                    </span>
                    <span>{formatCurrency(p.sellingRate)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Product</th>
                  <th className="text-right">MRP</th>
                  <th className="text-right">Rate</th>
                  <th className="text-right">Wholesale</th>
                  <th className="text-right">Qty</th>
                  <th className="text-right">Discount</th>
                  <th className="text-right">GST%</th>
                  <th className="text-right">Total</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {cart.length === 0 && (
                  <tr>
                    <td colSpan={10} className="text-center hint-text" style={{ padding: 28 }}>
                      Search and add products to start a new bill.
                    </td>
                  </tr>
                )}
                {cart.map((item, idx) => {
                  const line = calcLineItem(item)
                  const overStock = item.currentStock != null && item.qty > item.currentStock
                  return (
                    <tr key={item.productId} className={overStock ? 'row-warning' : ''}>
                      <td>{idx + 1}</td>
                      <td>
                        {useLocalLang && item.localName ? item.localName : item.name}
                        {overStock && <div className="hint-text" style={{ color: 'var(--warning)' }}>Only {item.currentStock} in stock</div>}
                      </td>
                      <td className="text-right">{formatCurrency(item.mrp)}</td>
                      <td className="text-right">
                        <input
                          id={`rate-input-${item.productId}`}
                          type="number"
                          min="0"
                          step="0.01"
                          className="cart-qty-input"
                          value={item.rate}
                          onChange={(e) => updateCartLine(item.productId, { rate: Math.max(0, Number(e.target.value)) })}
                        />
                      </td>
                      <td className="text-right hint-text" title="Wholesale price (incl. GST) — reference only; edit Rate to apply">
                        {item.wholesaleRate ? formatCurrency(item.wholesaleRate) : '—'}
                      </td>
                      <td className="text-right">
                        <input
                          type="number"
                          min="1"
                          className="cart-qty-input"
                          value={item.qty}
                          onChange={(e) => updateCartLine(item.productId, { qty: Math.max(1, Number(e.target.value)) })}
                        />
                      </td>
                      <td className="text-right">{line.discountAmt > 0 ? formatCurrency(line.discountAmt) : '—'}</td>
                      <td className="text-right">{item.gstRate}%</td>
                      <td className="text-right">{formatCurrency(line.total)}</td>
                      <td>
                        <button className="btn btn-sm btn-ghost" onClick={() => removeFromCart(item.productId)} aria-label="Remove">
                          ✕
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="summary-panel">
          <div className="summary-totals">
            <div className="summary-row">
              <span>Subtotal</span>
              <span>{formatCurrency(totals.subTotal)}</span>
            </div>
            <div className="summary-row">
              <span>Discount</span>
              <span>- {formatCurrency(totals.discountTotal)}</span>
            </div>
            <div className="summary-row">
              <span>Taxable Value</span>
              <span>{formatCurrency(totals.taxableTotal)}</span>
            </div>
            <div className="summary-row">
              <span>CGST</span>
              <span>{formatCurrency(totals.cgstTotal)}</span>
            </div>
            <div className="summary-row">
              <span>SGST</span>
              <span>{formatCurrency(totals.sgstTotal)}</span>
            </div>
            <div className="summary-row">
              <span>Round Off</span>
              <span>{formatCurrency(totals.roundOff)}</span>
            </div>
            <div className="summary-row grand">
              <span>Total</span>
              <span>{formatCurrency(totals.grandTotal)}</span>
            </div>
          </div>

          <div className="summary-side">
            <div className="summary-actions">
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                <input type="checkbox" checked={estimated} onChange={(e) => setEstimated(e.target.checked)} />
                Estimated Bill (deletable, separate EST- numbering)
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
                <input type="checkbox" checked={printWithoutTax} onChange={(e) => setPrintWithoutTax(e.target.checked)} />
                Print Without Tax Details (Simple Bill)
              </label>
              <button className="btn btn-success" onClick={saveBill} disabled={saving} style={{ width: '100%', marginBottom: '8px' }}>
                Save & Print Bill
              </button>
              <button className="btn" onClick={clearBill} style={{ width: '100%' }}>
                New Bill
              </button>
            </div>

            <div className="kbd-hint">
              <kbd>Alt</kbd> or <kbd>F2</kbd> Focus search&nbsp;&nbsp;
              <kbd>Ctrl</kbd>+<kbd>S</kbd> Save bill&nbsp;&nbsp;
              <kbd>Ctrl</kbd>+<kbd>N</kbd> Clear bill
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
