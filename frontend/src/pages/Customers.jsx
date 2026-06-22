import { useEffect, useMemo, useState } from 'react'
import * as customerService from '../services/customerService'
import { useToast } from '../context/ToastContext'
import Modal from '../components/Modal'

const EMPTY_FORM = { name: '', phone: '', address: '', gstNumber: '' }

export default function Customers() {
  const { showToast } = useToast()
  const [customers, setCustomers] = useState([])
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [error, setError] = useState('')

  const refresh = async () => {
    try {
      const data = await customerService.getAll()
      setCustomers(data)
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  useEffect(() => {
    refresh()
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return customers
    return customers.filter((c) => c.name.toLowerCase().includes(q) || (c.phone || '').includes(q))
  }, [customers, query])

  const openCreate = () => {
    setEditing('new')
    setForm(EMPTY_FORM)
    setError('')
  }

  const openEdit = (customer) => {
    setEditing(customer.id)
    setForm({ ...customer })
    setError('')
  }

  const closeModal = () => setEditing(null)
  const handleChange = (field, value) => setForm((prev) => ({ ...prev, [field]: value }))

  const handleSave = async () => {
    if (!form.name.trim()) {
      setError('Customer name is required')
      return
    }
    try {
      if (editing === 'new') {
        await customerService.create(form)
        showToast('Customer added', 'success')
      } else {
        await customerService.update(editing, form)
        showToast('Customer updated', 'success')
      }
      await refresh()
      closeModal()
    } catch (err) {
      setError(err.message)
    }
  }

  const handleDelete = async (customer) => {
    if (!window.confirm(`Delete "${customer.name}"?`)) return
    try {
      await customerService.remove(customer.id)
      await refresh()
      showToast('Customer deleted', 'success')
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  return (
    <div>
      <div className="toolbar">
        <h2>Customers</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            type="text"
            className="toolbar-search"
            placeholder="Search customers..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button className="btn btn-primary" onClick={openCreate}>
            + Add Customer
          </button>
        </div>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Phone</th>
              <th>Address</th>
              <th>GSTIN</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((c) => (
              <tr key={c.id}>
                <td>
                  {c.name} {c.isDefault && <span className="badge badge-muted">default</span>}
                </td>
                <td>{c.phone}</td>
                <td>{c.address}</td>
                <td>{c.gstNumber}</td>
                <td style={{ display: 'flex', gap: 6 }}>
                  <button className="btn btn-sm" onClick={() => openEdit(c)}>
                    Edit
                  </button>
                  {!c.isDefault && (
                    <button className="btn btn-sm btn-danger" onClick={() => handleDelete(c)}>
                      Delete
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <Modal
          title={editing === 'new' ? 'Add Customer' : 'Edit Customer'}
          onClose={closeModal}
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
          <div className="form-row">
            <label>Name *</label>
            <input type="text" value={form.name} onChange={(e) => handleChange('name', e.target.value)} />
          </div>
          <div className="form-row">
            <label>Phone</label>
            <input type="tel" value={form.phone} onChange={(e) => handleChange('phone', e.target.value)} />
          </div>
          <div className="form-row">
            <label>Address</label>
            <textarea rows={2} value={form.address} onChange={(e) => handleChange('address', e.target.value)} />
          </div>
          <div className="form-row">
            <label>GSTIN (optional, for B2B invoices)</label>
            <input type="text" value={form.gstNumber} onChange={(e) => handleChange('gstNumber', e.target.value)} />
          </div>
          {error && <p className="error-text">{error}</p>}
        </Modal>
      )}
    </div>
  )
}
