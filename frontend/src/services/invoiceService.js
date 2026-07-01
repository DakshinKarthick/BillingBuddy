import { apiFetch } from './api'

export async function getAll() {
  return await apiFetch('/invoices')
}

export async function getByUser(userId) {
  // Backend auth handles this automatically if the user is a CASHIER,
  // but we provide it here for compatibility with components using it.
  return await apiFetch('/invoices')
}

export async function getById(id) {
  return await apiFetch(`/invoices/${id}`)
}

export async function getTodaysSummary(userId = null) {
  const query = userId ? `?userId=${userId}` : ''
  return await apiFetch(`/invoices/today-summary${query}`)
}

export async function getGstSummary(from, to) {
  const qFrom = encodeURIComponent(from)
  const qTo = encodeURIComponent(to)
  return await apiFetch(`/reports/gst-summary?from=${qFrom}&to=${qTo}`)
}

export async function create(payload) {
  return await apiFetch('/invoices', { method: 'POST', body: payload })
}

// Delete an estimated bill. ADMIN/MANAGER only; the backend rejects deleting tax invoices.
export async function remove(id) {
  return await apiFetch(`/invoices/${id}`, { method: 'DELETE' })
}
