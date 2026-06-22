import { useState } from 'react'
import { useNavigate, useLocation, Navigate, Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

const defaultRouteFor = (role) => (role === 'CASHIER' ? '/billing' : '/')

export default function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  if (user) return <Navigate to={location.state?.from || defaultRouteFor(user.role)} replace />

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    try {
      const loggedIn = await login(username, password)
      navigate(location.state?.from || defaultRouteFor(loggedIn.role), { replace: true })
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="login-screen">
      <div className="login-card">
        <h1>BillingBuddy</h1>
        <p className="subtitle">Sign in to continue billing</p>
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
            />
          </div>
          {error && <p className="error-text">{error}</p>}
          <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
            Sign In
          </button>
        </form>
        <div className="login-demo-hint">
          Demo accounts:<br />
          admin / admin123 (Admin)<br />
          manager / manager123 (Manager)<br />
          cashier / cashier123 (Cashier)
        </div>
        <div style={{ marginTop: 12, textAlign: 'center' }}>
          <Link to="/setup" style={{ fontSize: 13 }}>⚙ Database setup</Link>
        </div>
      </div>
    </div>
  )
}
