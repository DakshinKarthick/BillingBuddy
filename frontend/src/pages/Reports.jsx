import { useEffect, useState } from 'react'
import * as invoiceService from '../services/invoiceService'
import { formatCurrency } from '../utils/format'

function startOfMonthIso() {
  const d = new Date()
  d.setDate(1)
  return d.toISOString().slice(0, 10)
}

function todayDateIso() {
  return new Date().toISOString().slice(0, 10)
}

export default function Reports() {
  const [from, setFrom] = useState(startOfMonthIso())
  const [to, setTo] = useState(todayDateIso())
  const [summary, setSummary] = useState({
    totalSales: 0,
    invoiceCount: 0,
    totalTax: 0,
    rateBreakup: []
  })

  useEffect(() => {
    invoiceService.getGstSummary(from, to)
      .then(setSummary)
      .catch(console.error)
  }, [from, to])

  return (
    <div>
      <div className="toolbar">
        <h2>GST &amp; Sales Reports</h2>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <span className="hint-text">to</span>
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">Total Sales</div>
          <div className="stat-value">{formatCurrency(summary.totalSales)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Bills</div>
          <div className="stat-value">{summary.invoiceCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total GST Collected</div>
          <div className="stat-value">{formatCurrency(summary.totalTax)}</div>
        </div>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>GST Rate</th>
              <th className="text-right">Taxable Value</th>
              <th className="text-right">CGST</th>
              <th className="text-right">SGST</th>
              <th className="text-right">Total Tax</th>
            </tr>
          </thead>
          <tbody>
            {summary.rateBreakup.length === 0 && (
              <tr>
                <td colSpan={5} className="text-center hint-text" style={{ padding: 28 }}>
                  No sales in the selected date range.
                </td>
              </tr>
            )}
            {summary.rateBreakup.map((row) => (
              <tr key={row.gstRate}>
                <td>{row.gstRate}%</td>
                <td className="text-right">{formatCurrency(row.taxableValue)}</td>
                <td className="text-right">{formatCurrency(row.cgst)}</td>
                <td className="text-right">{formatCurrency(row.sgst)}</td>
                <td className="text-right">{formatCurrency(row.totalTax)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
