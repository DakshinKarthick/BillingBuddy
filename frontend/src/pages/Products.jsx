import { useEffect, useMemo, useState } from 'react'
import * as productService from '../services/productService'
import { useToast } from '../context/ToastContext'
import { useAuth } from '../context/AuthContext'
import Modal from '../components/Modal'
import { formatCurrency } from '../utils/format'
import { GST_RATES } from '../utils/gst'

const EMPTY_FORM = {
  skuCode: '',
  barcode: '',
  name: '',
  localName: '',
  brand: '',
  unitMeasure: 'PCS',
  hsnCode: '',
  gstRate: 18,
  purchaseRate: '',
  sellingRate: '',
  wholesaleRate: '',
  mrp: '',
  reorderLevel: 5,
  currentStock: 0,
}

export default function Products() {
  const { showToast } = useToast()
  const { hasRole } = useAuth()
  const [products, setProducts] = useState([])
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [error, setError] = useState('')
  const [publishing, setPublishing] = useState(false)

  const refresh = () => {
    productService.getAll().then(setProducts).catch((err) => showToast(err.message, 'error'))
  }

  useEffect(() => {
    refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refresh is stable enough for this page
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return products
    return products.filter((p) => p.name.toLowerCase().includes(q) || p.skuCode.toLowerCase().includes(q))
  }, [products, query])

  const openCreate = () => {
    setEditing('new')
    setForm(EMPTY_FORM)
    setError('')
  }

  const openEdit = (product) => {
    setEditing(product.id)
    setForm({ ...product })
    setError('')
  }

  const closeModal = () => setEditing(null)

  const handleChange = (field, value) => setForm((prev) => ({ ...prev, [field]: value }))

  const handleSave = async () => {
    if (!form.skuCode.trim() || !form.name.trim()) {
      setError('SKU and Name are required')
      return
    }
    const payload = {
      ...form,
      gstRate: Number(form.gstRate),
      purchaseRate: Number(form.purchaseRate) || 0,
      sellingRate: Number(form.sellingRate) || 0,
      wholesaleRate: Number(form.wholesaleRate) || 0,
      mrp: Number(form.mrp) || 0,
      reorderLevel: Number(form.reorderLevel) || 0,
      currentStock: Number(form.currentStock) || 0,
    }
    try {
      if (editing === 'new') {
        await productService.create(payload)
        showToast('Product added', 'success')
      } else {
        await productService.update(editing, payload)
        showToast('Product updated', 'success')
      }
      refresh()
      closeModal()
    } catch (err) {
      setError(err.message)
    }
  }

  const handlePublish = async () => {
    setPublishing(true)
    try {
      const { published, removed, skipped } = await productService.publishToWeb()
      let msg = `Published ${published} product${published === 1 ? '' : 's'} to the web`
      if (removed) msg += `, removed ${removed}`
      if (skipped) msg += `, skipped ${skipped} (non-numeric SKU)`
      showToast(msg, 'success')
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setPublishing(false)
    }
  }

  const handleDelete = async (product) => {
    if (!window.confirm(`Delete "${product.name}"? This cannot be undone.`)) return
    try {
      await productService.remove(product.id)
      refresh()
      showToast('Product deleted', 'success')
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  return (
    <div>
      <div className="toolbar">
        <h2>Products</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            type="text"
            className="toolbar-search"
            placeholder="Search products..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {hasRole('ADMIN') && (
            <button className="btn" onClick={handlePublish} disabled={publishing} title="Push the catalog to the public StockViewer website">
              {publishing ? 'Publishing…' : '⤴ Publish to Web'}
            </button>
          )}
          <button className="btn btn-primary" onClick={openCreate}>
            + Add Product
          </button>
        </div>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>SKU</th>
              <th>Name</th>
              <th>Brand</th>
              <th className="text-right">GST%</th>
              <th className="text-right">Rate</th>
              <th className="text-right">Wholesale</th>
              <th className="text-right">MRP</th>
              <th className="text-right">Stock</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p.id} className={p.currentStock <= p.reorderLevel ? 'row-warning' : ''}>
                <td>{p.skuCode}</td>
                <td>{p.name}</td>
                <td>{p.brand}</td>
                <td className="text-right">{p.gstRate}%</td>
                <td className="text-right">{formatCurrency(p.sellingRate)}</td>
                <td className="text-right">{p.wholesaleRate ? formatCurrency(p.wholesaleRate) : '—'}</td>
                <td className="text-right">{formatCurrency(p.mrp)}</td>
                <td className="text-right">{p.currentStock}</td>
                <td style={{ display: 'flex', gap: 6 }}>
                  <button className="btn btn-sm" onClick={() => openEdit(p)}>
                    Edit
                  </button>
                  <button className="btn btn-sm btn-danger" onClick={() => handleDelete(p)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <Modal
          title={editing === 'new' ? 'Add Product' : 'Edit Product'}
          onClose={closeModal}
          width="560px"
          footer={
            <>
              <button className="btn" onClick={closeModal}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={handleSave}>
                Save
              </button>
            </>
          }
        >
          <div className="form-grid">
            <div className="form-row">
              <label>SKU Code *</label>
              <input type="text" value={form.skuCode} onChange={(e) => handleChange('skuCode', e.target.value)} />
            </div>
            <div className="form-row">
              <label>Barcode</label>
              <input type="text" value={form.barcode} onChange={(e) => handleChange('barcode', e.target.value)} />
            </div>
            <div className="form-row">
              <label>Name *</label>
              <input type="text" value={form.name} onChange={(e) => handleChange('name', e.target.value)} />
            </div>
            <div className="form-row">
              <label>Local Name</label>
              <input type="text" value={form.localName} onChange={(e) => handleChange('localName', e.target.value)} />
            </div>
            <div className="form-row">
              <label>Brand</label>
              <input type="text" value={form.brand} onChange={(e) => handleChange('brand', e.target.value)} />
            </div>
            <div className="form-row">
              <label>Unit</label>
              <input type="text" value={form.unitMeasure} onChange={(e) => handleChange('unitMeasure', e.target.value)} />
            </div>
            <div className="form-row">
              <label>HSN Code</label>
              <input type="text" value={form.hsnCode} onChange={(e) => handleChange('hsnCode', e.target.value)} />
            </div>
            <div className="form-row">
              <label>GST Rate</label>
              <select value={form.gstRate} onChange={(e) => handleChange('gstRate', e.target.value)}>
                {GST_RATES.map((r) => (
                  <option key={r} value={r}>
                    {r}%
                  </option>
                ))}
              </select>
            </div>
            <div className="form-row">
              <label>Purchase Rate</label>
              <input type="number" value={form.purchaseRate} onChange={(e) => handleChange('purchaseRate', e.target.value)} />
            </div>
            <div className="form-row">
              <label>Selling Rate (incl. GST)</label>
              <input type="number" value={form.sellingRate} onChange={(e) => handleChange('sellingRate', e.target.value)} />
            </div>
            <div className="form-row">
              <label>Wholesale Rate (incl. GST)</label>
              <input type="number" value={form.wholesaleRate} onChange={(e) => handleChange('wholesaleRate', e.target.value)} />
            </div>
            <div className="form-row">
              <label>MRP (incl. GST)</label>
              <input type="number" value={form.mrp} onChange={(e) => handleChange('mrp', e.target.value)} />
            </div>
            <div className="form-row">
              <label>Reorder Level</label>
              <input type="number" value={form.reorderLevel} onChange={(e) => handleChange('reorderLevel', e.target.value)} />
            </div>
            <div className="form-row">
              <label>Current Stock</label>
              <input type="number" value={form.currentStock} onChange={(e) => handleChange('currentStock', e.target.value)} />
            </div>
          </div>
          {error && <p className="error-text">{error}</p>}
        </Modal>
      )}
    </div>
  )
}
