import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import * as invoiceService from '../services/invoiceService'
import * as productService from '../services/productService'
import * as customerService from '../services/customerService'
import { formatCurrency, formatDateTime } from '../utils/format'

export default function Dashboard() {
  const { user, hasRole } = useAuth()
  const { showToast } = useToast()

  const [summary, setSummary] = useState({ count: 0, total: 0 })
  const [recentInvoices, setRecentInvoices] = useState([])
  const [lowStock, setLowStock] = useState([])
  const [totalProducts, setTotalProducts] = useState(0)
  const [totalCustomers, setTotalCustomers] = useState(0)

  useEffect(() => {
    invoiceService.getTodaysSummary().then(setSummary).catch(console.error)
    invoiceService.getAll().then((all) => setRecentInvoices(all.slice(0, 5))).catch(console.error)
    productService.getLowStock().then(setLowStock).catch(console.error)
    productService.getActive().then((products) => setTotalProducts(products.length)).catch(console.error)
    customerService.getAll().then((c) => setTotalCustomers(c.length)).catch(console.error)
  }, [])

  const handleDelete = async (inv) => {
    if (!window.confirm(`Delete estimated bill ${inv.invoiceNumber}? This cannot be undone.`)) return
    try {
      await invoiceService.remove(inv.id)
      setRecentInvoices((prev) => prev.filter((i) => i.id !== inv.id))
      showToast('Estimated bill deleted', 'success')
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  return (
    <div>
      <h2>Welcome, {user.fullName}</h2>
      <p className="hint-text" style={{ marginBottom: 20 }}>
        Here&apos;s what&apos;s happening with your store today.
      </p>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">Today&apos;s Sales</div>
          <div className="stat-value">{formatCurrency(summary.total)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Today&apos;s Bills</div>
          <div className="stat-value">{summary.count}</div>
        </div>
        {hasRole('ADMIN', 'MANAGER') && (
          <>
            <div className="stat-card">
              <div className="stat-label">Active Products</div>
              <div className="stat-value">{totalProducts}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Customers</div>
              <div className="stat-value">{totalCustomers}</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Low Stock Items</div>
              <div className="stat-value" style={{ color: lowStock.length ? 'var(--danger)' : undefined }}>
                {lowStock.length}
              </div>
            </div>
          </>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: hasRole('ADMIN', 'MANAGER') ? '1fr 320px' : '1fr', gap: 16 }}>
        <div className="table-wrap">
          <div className="toolbar" style={{ padding: '14px 16px 0' }}>
            <h3>Recent Bills</h3>
            <Link to="/billing" className="btn btn-primary btn-sm">
              + New Bill
            </Link>
          </div>
          <table>
            <thead>
              <tr>
                <th>Invoice #</th>
                <th>Date</th>
                <th className="text-right">Amount</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {recentInvoices.length === 0 && (
                <tr>
                  <td colSpan={4} className="text-center hint-text" style={{ padding: 24 }}>
                    No bills yet. Create your first bill.
                  </td>
                </tr>
              )}
              {recentInvoices.map((inv) => (
                <tr key={inv.id}>
                  <td>
                    {inv.invoiceNumber}
                    {inv.estimated && <span className="badge badge-muted" style={{ marginLeft: 6 }}>EST</span>}
                  </td>
                  <td>{formatDateTime(inv.date)}</td>
                  <td className="text-right">{formatCurrency(inv.grandTotal)}</td>
                  <td style={{ display: 'flex', gap: 6 }}>
                    <Link to={`/invoices/${inv.id}`} className="btn btn-sm">
                      View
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

        {hasRole('ADMIN', 'MANAGER') && (
          <div className="card card-pad">
            <h3>Low Stock Alerts</h3>
            {lowStock.length === 0 && <p className="hint-text">All products are sufficiently stocked.</p>}
            {lowStock.map((p) => (
              <div
                key={p.id}
                style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border)' }}
              >
                <span>{p.name}</span>
                <span className="badge badge-danger">{p.currentStock} left</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
