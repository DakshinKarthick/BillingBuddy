import { useState, useEffect, useRef } from 'react'
import { useNavigate, useLocation, Navigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../services/api'

// All roles land on New Bill; ADMIN/MANAGER can navigate to Dashboard from sidebar.
const defaultRouteFor = (_role) => '/billing'

/** Returns true if we're running as a bundled Tauri desktop app */
const isTauriProd = typeof window !== 'undefined'
  && '__TAURI_INTERNALS__' in window
  && import.meta.env.PROD

/** Poll the backend health endpoint until it responds, then callback. */
function useBackendReady(onReady) {
  const [waiting, setWaiting] = useState(false)
  const timer = useRef(null)

  const startWaiting = () => {
    setWaiting(true)
    const poll = async () => {
      try {
        await apiFetch('/auth/health', { auth: false })
        setWaiting(false)
        clearTimeout(timer.current)
        onReady()
      } catch {
        timer.current = setTimeout(poll, 2000)
      }
    }
    timer.current = setTimeout(poll, 1500)
  }

  useEffect(() => () => clearTimeout(timer.current), [])

  return { waiting, startWaiting }
}

export default function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const { waiting, startWaiting } = useBackendReady(() => {
    // Backend just came up — auto-submit if we have credentials
    if (username && password) doLogin()
  })

  if (user) return <Navigate to={location.state?.from || defaultRouteFor(user.role)} replace />

  const isFetchError = (err) =>
    err.message === 'Failed to fetch' || err.message.includes('NetworkError') || err.message.includes('fetch')

  const doLogin = async () => {
    setError('')
    setSubmitting(true)
    try {
      const loggedIn = await login(username, password)
      navigate(location.state?.from || defaultRouteFor(loggedIn.role), { replace: true })
    } catch (err) {
      setSubmitting(false)
      // In the bundled Tauri app, a network error right after launch means the
      // Spring Boot backend is still starting up (~8s). Auto-retry until ready.
      if (isTauriProd && isFetchError(err)) {
        startWaiting()
      } else {
        setError(err.message)
      }
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    doLogin()
  }

  return (
    <div className="login-screen">
      <div className="login-card">
        <h1>BillingBuddy</h1>
        <p className="subtitle">Sign in to continue billing</p>

        {waiting ? (
          <div className="backend-starting" style={{ textAlign: 'center', padding: '24px 0' }}>
            <div className="spinner" style={{
              width: 36, height: 36, border: '3px solid var(--border)',
              borderTopColor: 'var(--primary)', borderRadius: '50%',
              animation: 'spin 0.8s linear infinite', margin: '0 auto 14px',
            }} />
            <p style={{ margin: 0, fontSize: 14, color: 'var(--text-muted)' }}>
              Backend starting up, please wait…
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <label htmlFor="username">Username</label>
              <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoFocus
                required
                disabled={submitting}
              />
            </div>
            <div className="form-row">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={submitting}
              />
            </div>
            {error && <p className="error-text">{error}</p>}
            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%', justifyContent: 'center' }}
              disabled={submitting}
            >
              {submitting ? 'Signing in…' : 'Sign In'}
            </button>
          </form>
        )}

        <div style={{ marginTop: 12, textAlign: 'center' }}>
          <Link to="/setup" style={{ fontSize: 13 }}>⚙ Database setup</Link>
        </div>
      </div>
    </div>
  )
}
