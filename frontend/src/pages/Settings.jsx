import { useState } from 'react'
import * as settingsService from '../services/settingsService'
import { useToast } from '../context/ToastContext'
import { GST_RATES } from '../utils/gst'

export default function Settings() {
  const { showToast } = useToast()
  const [form, setForm] = useState(() => settingsService.getSettings())

  const handleChange = (field, value) => setForm((prev) => ({ ...prev, [field]: value }))

  const handleSave = (e) => {
    e.preventDefault()
    settingsService.updateSettings({
      ...form,
      defaultGstRate: Number(form.defaultGstRate),
    })
    showToast('Settings saved', 'success')
  }

  return (
    <div>
      <h2>Store Settings</h2>
      <p className="hint-text" style={{ marginBottom: 20 }}>
        These details appear on every printed invoice.
      </p>

      <form className="card card-pad" style={{ maxWidth: 560 }} onSubmit={handleSave}>
        <div className="form-row">
          <label>Company Name</label>
          <input type="text" value={form.companyName} onChange={(e) => handleChange('companyName', e.target.value)} />
        </div>
        <div className="form-row">
          <label>Address</label>
          <textarea rows={2} value={form.address} onChange={(e) => handleChange('address', e.target.value)} />
        </div>
        <div className="form-grid">
          <div className="form-row">
            <label>Phone</label>
            <input type="tel" value={form.phone} onChange={(e) => handleChange('phone', e.target.value)} />
          </div>
          <div className="form-row">
            <label>GSTIN</label>
            <input type="text" value={form.gstNumber} onChange={(e) => handleChange('gstNumber', e.target.value)} />
          </div>
          <div className="form-row">
            <label>Invoice Prefix</label>
            <input type="text" value={form.invoicePrefix} onChange={(e) => handleChange('invoicePrefix', e.target.value)} />
          </div>
          <div className="form-row">
            <label>Default GST Rate (for new products)</label>
            <select value={form.defaultGstRate} onChange={(e) => handleChange('defaultGstRate', e.target.value)}>
              {GST_RATES.map((r) => (
                <option key={r} value={r}>
                  {r}%
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="hint-text">Next invoice number will be: {form.invoicePrefix}-{String(form.nextInvoiceSeq).padStart(5, '0')}</p>
        <button type="submit" className="btn btn-primary" style={{ marginTop: 12 }}>
          Save Settings
        </button>
      </form>
    </div>
  )
}
