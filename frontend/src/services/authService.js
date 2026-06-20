import { db } from './db'

const SESSION_KEY = 'billingbuddy_session'

function sanitize(user) {
  const safe = { ...user }
  delete safe.password
  return safe
}

export function login(username, password) {
  const data = db.readDb()
  const user = data.users.find(
    (u) => u.username.toLowerCase() === username.trim().toLowerCase() && u.password === password
  )
  if (!user) throw new Error('Invalid username or password')
  if (!user.active) throw new Error('This account has been deactivated')
  const safe = sanitize(user)
  localStorage.setItem(SESSION_KEY, JSON.stringify(safe))
  return safe
}

export function logout() {
  localStorage.removeItem(SESSION_KEY)
}

export function getSession() {
  const raw = localStorage.getItem(SESSION_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}
