import { useMemo, useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import * as invoiceService from '../services/invoiceService'
import * as customerService from '../services/customerService'
import { formatCurrency, formatDateTime } from '../utils/format'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'

export default function Invoices() {
  const { hasRole } = useAuth()
  const { showToast } = useToast()
  const [query, setQuery] = useState('')
  const [invoices, setInvoices] = useState([])
  const [customersById, setCustomersById] = useState({})

  const handleDelete = async (inv) => {
    if (!window.confirm(`Delete estimated bill ${inv.invoiceNumber}? This cannot be undone.`)) return
    try {
      await invoiceService.remove(inv.id)
      setInvoices((prev) => prev.filter((i) => i.id !== inv.id))
      showToast('Estimated bill deleted', 'success')
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  useEffect(() => {
    invoiceService.getAll().then(setInvoices).catch(console.error)
    customerService.getAll().then((customers) => {
      const map = {}
      customers.forEach((c) => (map[c.id] = c.name))
      setCustomersById(map)
    }).catch(console.error)
  }, [])

  const filteredInvoices = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return invoices
    return invoices.filter(
      (inv) =>
        inv.invoiceNumber.toLowerCase().includes(q) ||
        (customersById[inv.customerId] || '').toLowerCase().includes(q)
    )
  }, [invoices, query, customersById])

  return (
    <div>
      <div className="toolbar">
        <h2>Invoices</h2>
        <input
          type="text"
          className="toolbar-search"
          placeholder="Search invoice # or customer..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Invoice #</th>
              <th>Date</th>
              <th>Customer</th>
              <th>Items</th>
              <th>Payment</th>
              <th>Billed By</th>
              <th className="text-right">Amount</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filteredInvoices.length === 0 && (
              <tr>
                <td colSpan={8} className="text-center hint-text" style={{ padding: 28 }}>
                  No invoices found.
                </td>
              </tr>
            )}
            {filteredInvoices.map((inv) => (
              <tr key={inv.id}>
                <td>
                  {inv.invoiceNumber}
                  {inv.estimated && <span className="badge badge-muted" style={{ marginLeft: 6 }}>EST</span>}
                </td>
                <td>{formatDateTime(inv.date)}</td>
                <td>{customersById[inv.customerId] || 'Walk-in Customer'}</td>
                <td>{inv.items.length}</td>
                <td>
                  <span className="badge badge-muted">{inv.paymentMode}</span>
                </td>
                <td>{inv.createdByName}</td>
                <td className="text-right">{formatCurrency(inv.grandTotal)}</td>
                <td style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                  <Link to={`/invoices/${inv.id}`} className="btn btn-sm btn-ghost">
                    View
                  </Link>
                  <Link to={`/invoices/${inv.id}?print=true&simple=true`} className="btn btn-sm">
                    Print Simple
                  </Link>
                  <Link to={`/invoices/${inv.id}?print=true`} className="btn btn-sm btn-primary">
                    Print Tax
                  </Link>
                  {inv.estimated && hasRole('ADMIN', 'MANAGER') && (
                    <button className="btn btn-sm btn-danger" onClick={() => handleDelete(inv)}>
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
