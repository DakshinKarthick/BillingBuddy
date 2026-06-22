import { useEffect, useState } from 'react'
import * as settingsService from '../services/settingsService'
import { useToast } from '../context/ToastContext'
import { GST_RATES } from '../utils/gst'

export default function Settings() {
  const { showToast } = useToast()
  const [form, setForm] = useState(null)

  useEffect(() => {
    settingsService.getSettings()
      .then(setForm)
      .catch((err) => showToast(err.message, 'error'))
  }, [showToast])

  const handleChange = (field, value) => setForm((prev) => ({ ...prev, [field]: value }))

  const handleSave = async (e) => {
    e.preventDefault()
    try {
      await settingsService.updateSettings({
        ...form,
        defaultGstRate: Number(form.defaultGstRate),
        defaultReorderLevel: Number(form.defaultReorderLevel) || 0,
        autoPrint: !!form.autoPrint,
      })
      showToast('Settings saved', 'success')
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  if (!form) return <div className="card card-pad">Loading...</div>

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
        <div className="form-row">
          <label>Invoice Footer (printed at the bottom of every bill)</label>
          <textarea
            rows={2}
            value={form.invoiceFooter || ''}
            onChange={(e) => handleChange('invoiceFooter', e.target.value)}
          />
        </div>
        <div className="form-grid">
          <div className="form-row">
            <label>Default Reorder Level (new products)</label>
            <input
              type="number"
              value={form.defaultReorderLevel ?? 5}
              onChange={(e) => handleChange('defaultReorderLevel', e.target.value)}
            />
          </div>
          <div className="form-row">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input
                type="checkbox"
                checked={!!form.autoPrint}
                onChange={(e) => handleChange('autoPrint', e.target.checked)}
                style={{ width: 'auto' }}
              />
              Auto-print bill after saving
            </label>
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
