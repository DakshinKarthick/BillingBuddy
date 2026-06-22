import { apiFetch, setToken, clearToken } from './api'

const SESSION_KEY = 'billingbuddy_session'

export async function login(username, password) {
  const { token, user } = await apiFetch('/auth/login', {
    method: 'POST',
    body: { username, password },
    auth: false,
  })
  setToken(token)
  localStorage.setItem(SESSION_KEY, JSON.stringify(user))
  return user
}

export function logout() {
  clearToken()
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
