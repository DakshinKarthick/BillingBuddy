import { createContext, useContext, useState } from 'react'
import * as authService from '../services/authService'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => authService.getSession())

  const login = async (username, password) => {
    const loggedIn = await authService.login(username, password)
    setUser(loggedIn)
    return loggedIn
  }

  const logout = () => {
    authService.logout()
    setUser(null)
  }

  const hasRole = (...roles) => !!user && roles.includes(user.role)

  return <AuthContext.Provider value={{ user, login, logout, hasRole }}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components -- shared hook lives with its provider
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
