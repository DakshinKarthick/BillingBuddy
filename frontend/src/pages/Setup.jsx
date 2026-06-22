import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

// This screen edits *infrastructure* config (DB connection + backend URL) that the
// Rust/Tauri layer persists to a file in the OS app-data folder. It works only in
// the desktop app (Tauri); in a browser there's no native side to talk to.
const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window

async function invokeCmd(cmd, args) {
  const { invoke } = await import('@tauri-apps/api/core')
  return invoke(cmd, args)
}

const DEFAULTS = {
  api_base_url: 'http://localhost:8080',
  db_host: 'localhost',
  db_port: 5432,
  db_name: 'billingbuddy',
  db_user: 'postgres',
  db_password: '',
}

const FIELDS = [
  ['api_base_url', 'Backend API URL', 'text'],
  ['db_host', 'Database host', 'text'],
  ['db_port', 'Port', 'number'],
  ['db_name', 'Database name', 'text'],
  ['db_user', 'Database username', 'text'],
  ['db_password', 'Database password', 'password'],
]

export default function Setup() {
  const [config, setConfig] = useState(DEFAULTS)
  const [status, setStatus] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!isTauri) return
    invokeCmd('get_app_config')
      .then((c) => setConfig({ ...DEFAULTS, ...c }))
      .catch((e) => setStatus({ type: 'error', msg: String(e) }))
  }, [])

  const set = (key, value) => setConfig((prev) => ({ ...prev, [key]: value }))
  const payload = () => ({ config: { ...config, db_port: Number(config.db_port) || 5432 } })

  const testConn = async () => {
    setBusy(true)
    setStatus(null)
    try {
      setStatus({ type: 'success', msg: await invokeCmd('test_db_connection', payload()) })
    } catch (e) {
      setStatus({ type: 'error', msg: String(e) })
    } finally {
      setBusy(false)
    }
  }

  const save = async () => {
    setBusy(true)
    setStatus(null)
    try {
      const path = await invokeCmd('save_app_config', payload())
      setStatus({ type: 'success', msg: `Saved to ${path}. Restart the app to apply.` })
    } catch (e) {
      setStatus({ type: 'error', msg: String(e) })
    } finally {
      setBusy(false)
    }
  }

  if (!isTauri) {
    return (
      <div className="login-screen">
        <div className="login-card">
          <h1>Database Setup</h1>
          <p className="subtitle">Available in the BillingBuddy desktop app.</p>
          <p style={{ fontSize: 14, lineHeight: 1.5 }}>
            In a browser, the connection comes from the backend&apos;s{' '}
            <code>application.properties</code>. Launch the desktop app
            (<code>npm run tauri dev</code>) to edit it here.
          </p>
          <Link to="/login" className="btn btn-primary">Back to sign in</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="login-screen">
      <div className="login-card" style={{ maxWidth: 460 }}>
        <h1>Database Setup</h1>
        <p className="subtitle">Where this copy of BillingBuddy stores its data.</p>
        {FIELDS.map(([key, label, type]) => (
          <div className="form-row" key={key}>
            <label htmlFor={key}>{label}</label>
            <input
              id={key}
              type={type}
              value={config[key]}
              onChange={(e) => set(key, e.target.value)}
            />
          </div>
        ))}
        {status && (
          <p style={{ color: status.type === 'error' ? '#c0392b' : '#1e7e34', marginTop: 8 }}>
            {status.msg}
          </p>
        )}
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <button className="btn" onClick={testConn} disabled={busy}>
            {busy ? 'Working…' : 'Test connection'}
          </button>
          <button className="btn btn-primary" onClick={save} disabled={busy}>
            Save
          </button>
        </div>
        <div className="login-demo-hint" style={{ marginTop: 16 }}>
          Stored in your user app-data folder, so it survives restarts and updates.
          Applied to the backend when it launches as a bundled sidecar.
        </div>
        <div style={{ marginTop: 12 }}>
          <Link to="/login">← Back to sign in</Link>
        </div>
      </div>
    </div>
  )
}
