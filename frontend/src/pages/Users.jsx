import { useState } from 'react'
import * as userService from '../services/userService'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import Modal from '../components/Modal'

const ROLES = ['ADMIN', 'MANAGER', 'CASHIER']
const EMPTY_FORM = { username: '', fullName: '', password: '', role: 'CASHIER' }

export default function Users() {
  const { user: currentUser } = useAuth()
  const { showToast } = useToast()
  const [users, setUsers] = useState(() => userService.getAll())
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [error, setError] = useState('')

  const refresh = () => setUsers(userService.getAll())

  const openCreate = () => {
    setEditing('new')
    setForm(EMPTY_FORM)
    setError('')
  }

  const openEdit = (u) => {
    setEditing(u.id)
    setForm({ ...u, password: '' })
    setError('')
  }

  const closeModal = () => setEditing(null)
  const handleChange = (field, value) => setForm((prev) => ({ ...prev, [field]: value }))

  const handleSave = () => {
    if (!form.username.trim() || !form.fullName.trim()) {
      setError('Username and full name are required')
      return
    }
    if (editing === 'new' && !form.password) {
      setError('Password is required for new users')
      return
    }
    try {
      if (editing === 'new') {
        userService.create(form)
        showToast('User created', 'success')
      } else {
        userService.update(editing, form, currentUser.id)
        showToast('User updated', 'success')
      }
      refresh()
      closeModal()
    } catch (err) {
      setError(err.message)
    }
  }

  const handleToggleActive = (u) => {
    try {
      userService.update(u.id, { active: !u.active }, currentUser.id)
      refresh()
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  const handleDelete = (u) => {
    if (!window.confirm(`Delete user "${u.username}"?`)) return
    try {
      userService.remove(u.id, currentUser.id)
      refresh()
      showToast('User deleted', 'success')
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  return (
    <div>
      <div className="toolbar">
        <h2>Users</h2>
        <button className="btn btn-primary" onClick={openCreate}>
          + Add User
        </button>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Username</th>
              <th>Full Name</th>
              <th>Role</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.username}</td>
                <td>{u.fullName}</td>
                <td>
                  <span className="role-badge">{u.role}</span>
                </td>
                <td>
                  <span className={`badge ${u.active ? 'badge-success' : 'badge-danger'}`}>
                    {u.active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td style={{ display: 'flex', gap: 6 }}>
                  <button className="btn btn-sm" onClick={() => openEdit(u)}>
                    Edit
                  </button>
                  <button
                    className="btn btn-sm"
                    onClick={() => handleToggleActive(u)}
                    disabled={u.id === currentUser.id}
                  >
                    {u.active ? 'Deactivate' : 'Activate'}
                  </button>
                  <button
                    className="btn btn-sm btn-danger"
                    onClick={() => handleDelete(u)}
                    disabled={u.id === currentUser.id}
                  >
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
          title={editing === 'new' ? 'Add User' : 'Edit User'}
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
            <label>Username *</label>
            <input
              type="text"
              value={form.username}
              disabled={editing !== 'new'}
              onChange={(e) => handleChange('username', e.target.value)}
            />
          </div>
          <div className="form-row">
            <label>Full Name *</label>
            <input type="text" value={form.fullName} onChange={(e) => handleChange('fullName', e.target.value)} />
          </div>
          <div className="form-row">
            <label>{editing === 'new' ? 'Password *' : 'New Password (leave blank to keep current)'}</label>
            <input type="password" value={form.password} onChange={(e) => handleChange('password', e.target.value)} />
          </div>
          <div className="form-row">
            <label>Role</label>
            <select value={form.role} onChange={(e) => handleChange('role', e.target.value)}>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          {error && <p className="error-text">{error}</p>}
        </Modal>
      )}
    </div>
  )
}
