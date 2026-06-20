import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function ProtectedRoute({ roles, children }) {
  const { user } = useAuth()

  if (!user) return <Navigate to="/login" replace />

  if (roles && !roles.includes(user.role)) {
    return (
      <div className="card card-pad">
        <h2>Access restricted</h2>
        <p className="hint-text">Your role ({user.role}) does not have permission to view this page.</p>
      </div>
    )
  }

  return children
}
