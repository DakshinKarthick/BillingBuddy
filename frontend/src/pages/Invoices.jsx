import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import * as invoiceService from '../services/invoiceService'
import * as customerService from '../services/customerService'
import { formatCurrency, formatDateTime } from '../utils/format'

export default function Invoices() {
  const { user } = useAuth()
  const [query, setQuery] = useState('')

  const customersById = useMemo(() => {
    const map = {}
    customerService.getAll().forEach((c) => (map[c.id] = c.name))
    return map
  }, [])

  const invoices = useMemo(() => {
    const all = user.role === 'CASHIER' ? invoiceService.getByUser(user.id) : invoiceService.getAll()
    const q = query.trim().toLowerCase()
    if (!q) return all
    return all.filter(
      (inv) =>
        inv.invoiceNumber.toLowerCase().includes(q) ||
        (customersById[inv.customerId] || '').toLowerCase().includes(q)
    )
  }, [user, query, customersById])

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
            {invoices.length === 0 && (
              <tr>
                <td colSpan={8} className="text-center hint-text" style={{ padding: 28 }}>
                  No invoices found.
                </td>
              </tr>
            )}
            {invoices.map((inv) => (
              <tr key={inv.id}>
                <td>{inv.invoiceNumber}</td>
                <td>{formatDateTime(inv.date)}</td>
                <td>{customersById[inv.customerId] || 'Walk-in Customer'}</td>
                <td>{inv.items.length}</td>
                <td>
                  <span className="badge badge-muted">{inv.paymentMode}</span>
                </td>
                <td>{inv.createdByName}</td>
                <td className="text-right">{formatCurrency(inv.grandTotal)}</td>
                <td>
                  <Link to={`/invoices/${inv.id}`} className="btn btn-sm">
                    View
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
