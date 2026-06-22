import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import * as productService from '../services/productService'
import * as customerService from '../services/customerService'
import * as invoiceService from '../services/invoiceService'
import { calcLineItem, calcInvoiceTotals } from '../utils/gst'
import { formatCurrency } from '../utils/format'

const PAYMENT_MODES = ['CASH', 'CARD', 'UPI', 'CREDIT']

export default function Billing() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [customers, setCustomers] = useState([])

  useEffect(() => {
    customerService.getAll().then(setCustomers).catch(console.error)
  }, [])
  const [customerId, setCustomerId] = useState(1)
  const [paymentMode, setPaymentMode] = useState('CASH')
  const [query, setQuery] = useState('')
  const [cart, setCart] = useState([])
  const [saving, setSaving] = useState(false)
  const searchRef = useRef(null)

  const [suggestions, setSuggestions] = useState([])
  const totals = useMemo(() => calcInvoiceTotals(cart), [cart])

  useEffect(() => {
    if (!query.trim()) {
      setSuggestions([])
      return
    }
    let cancelled = false
    productService.search(query).then((results) => {
      if (!cancelled) setSuggestions(results.slice(0, 8))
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
          mrp: product.mrp,
          rate: product.sellingRate,
          qty: 1,
          discount: 0,
          gstRate: product.gstRate,
          currentStock: product.currentStock,
        },
      ]
    })
    setQuery('')
    searchRef.current?.focus()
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
  }

  const saveBill = async () => {
    if (!cart.length) {
      showToast('Add at least one product to the bill', 'error')
      return
    }
    setSaving(true)
    try {
      const invoice = await invoiceService.create({ customerId, items: cart, paymentMode })
      showToast(`Bill ${invoice.invoiceNumber} saved`, 'success')
      clearBill()
      // window.open('_blank') is blocked in the Tauri webview, so navigate in-app to
      // the printable invoice; it auto-prints, then returns here for the next bill.
      navigate(`/invoices/${invoice.id}?print=true`)
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  useEffect(() => {
    const handler = (e) => {
      if (e.ctrlKey && e.key.toLowerCase() === 's') {
        e.preventDefault()
        saveBill()
      }
      if (e.ctrlKey && e.key.toLowerCase() === 'n') {
        e.preventDefault()
        clearBill()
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
          <input type="text" value={new Date().toLocaleDateString('en-IN')} disabled />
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
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
            {suggestions.length > 0 && (
              <div className="search-suggestions">
                {suggestions.map((p) => (
                  <div key={p.id} className="search-suggestion-item" onClick={() => addToCart(p)}>
                    <span>
                      {p.name} <span className="hint-text">({p.skuCode})</span>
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
                    <td colSpan={9} className="text-center hint-text" style={{ padding: 28 }}>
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
                        {item.name}
                        {overStock && <div className="hint-text" style={{ color: 'var(--warning)' }}>Only {item.currentStock} in stock</div>}
                      </td>
                      <td className="text-right">{formatCurrency(item.mrp)}</td>
                      <td className="text-right">{formatCurrency(item.rate)}</td>
                      <td className="text-right">
                        <input
                          type="number"
                          min="1"
                          className="cart-qty-input"
                          value={item.qty}
                          onChange={(e) => updateCartLine(item.productId, { qty: Math.max(1, Number(e.target.value)) })}
                        />
                      </td>
                      <td className="text-right">
                        <input
                          type="number"
                          min="0"
                          className="cart-discount-input"
                          value={item.discount}
                          onChange={(e) => updateCartLine(item.productId, { discount: Math.max(0, Number(e.target.value)) })}
                        />
                      </td>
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

          <div className="summary-actions">
            <button className="btn btn-success" onClick={saveBill} disabled={saving}>
              Save & Print Bill
            </button>
            <button className="btn" onClick={clearBill}>
              New Bill
            </button>
          </div>

          <div className="kbd-hint">
            <kbd>Ctrl</kbd>+<kbd>S</kbd> Save bill&nbsp;&nbsp;
            <kbd>Ctrl</kbd>+<kbd>N</kbd> Clear bill
          </div>
        </div>
      </div>
    </div>
  )
}
