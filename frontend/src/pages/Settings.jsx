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
        keyboardShortcutsEnabled: form.keyboardShortcutsEnabled !== false,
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
          <label>Invoice Top Header (Optional, e.g. Deity Invocation)</label>
          <input type="text" value={form.invoiceTopHeader || ''} onChange={(e) => handleChange('invoiceTopHeader', e.target.value)} />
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

        <hr style={{ margin: '20px 0', border: 0, borderTop: '1px solid #eee' }} />
        <h3 style={{ marginBottom: 4 }}>Local Language (Tamil) Settings</h3>
        <p className="hint-text" style={{ marginBottom: 12 }}>
          These are used on the printed invoice when the cashier switches to the Local language in the sidebar.
        </p>
        <div className="form-row">
          <label>Local Company Name</label>
          <input type="text" value={form.localCompanyName || ''} onChange={(e) => handleChange('localCompanyName', e.target.value)} />
        </div>
        <div className="form-row">
          <label>Local Invoice Top Header (Optional)</label>
          <input type="text" value={form.localInvoiceTopHeader || ''} onChange={(e) => handleChange('localInvoiceTopHeader', e.target.value)} />
        </div>
        <div className="form-row">
          <label>Local Address</label>
          <textarea rows={2} value={form.localAddress || ''} onChange={(e) => handleChange('localAddress', e.target.value)} />
        </div>
        <div className="form-grid">
          <div className="form-row">
            <label>Column: Item</label>
            <input type="text" value={form.localColItem || ''} placeholder="e.g. பொருள்" onChange={(e) => handleChange('localColItem', e.target.value)} />
          </div>
          <div className="form-row">
            <label>Column: Qty</label>
            <input type="text" value={form.localColQty || ''} placeholder="e.g. அளவு" onChange={(e) => handleChange('localColQty', e.target.value)} />
          </div>
          <div className="form-row">
            <label>Column: Rate</label>
            <input type="text" value={form.localColRate || ''} placeholder="e.g. விலை" onChange={(e) => handleChange('localColRate', e.target.value)} />
          </div>
          <div className="form-row">
            <label>Column: Amount</label>
            <input type="text" value={form.localColAmount || ''} placeholder="e.g. மொத்தம்" onChange={(e) => handleChange('localColAmount', e.target.value)} />
          </div>
        </div>
        <div className="form-row">
          <label>Local Invoice Footer (e.g. ★ செவ்வாய் கடைவிடுமுறை ★)</label>
          <textarea rows={2} value={form.localInvoiceFooter || ''} onChange={(e) => handleChange('localInvoiceFooter', e.target.value)} />
        </div>

        <hr style={{ margin: '20px 0', border: 0, borderTop: '1px solid #eee' }} />
        <h3 style={{ marginBottom: 4 }}>Web Publishing (Supabase)</h3>
        <p className="hint-text" style={{ marginBottom: 12 }}>
          Used by Products → Publish to Web. Paste your Supabase <strong>secret</strong> (service_role)
          key — never the publishable one.
        </p>
        <div className="form-row">
          <label>Supabase URL</label>
          <input
            type="text"
            placeholder="https://xxxx.supabase.co"
            value={form.supabaseUrl || ''}
            onChange={(e) => handleChange('supabaseUrl', e.target.value)}
          />
        </div>
        <div className="form-row">
          <label>Supabase Secret Key</label>
          <input
            type="password"
            placeholder="sb_secret_…"
            value={form.supabaseServiceKey || ''}
            onChange={(e) => handleChange('supabaseServiceKey', e.target.value)}
          />
        </div>

        <hr style={{ margin: '20px 0', border: 0, borderTop: '1px solid #eee' }} />
        <h3 style={{ marginBottom: 4 }}>Keyboard Shortcuts (billing screen)</h3>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <input
            type="checkbox"
            checked={form.keyboardShortcutsEnabled !== false}
            onChange={(e) => handleChange('keyboardShortcutsEnabled', e.target.checked)}
            style={{ width: 'auto' }}
          />
          Enable keyboard shortcuts
        </label>
        <ul className="hint-text" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.8 }}>
          <li><kbd>↓</kbd>/<kbd>↑</kbd> move through search results, <kbd>Enter</kbd> adds the highlighted one (also handles a barcode scanner)</li>
          <li><kbd>Esc</kbd> clears the search</li>
          <li><kbd>F2</kbd> focus search&nbsp;·&nbsp;<kbd>F9</kbd> or <kbd>Ctrl</kbd>+<kbd>S</kbd> save &amp; print&nbsp;·&nbsp;<kbd>Ctrl</kbd>+<kbd>N</kbd> new bill</li>
        </ul>

        <button type="submit" className="btn btn-primary" style={{ marginTop: 16 }}>
          Save Settings
        </button>
      </form>
    </div>
  )
}
