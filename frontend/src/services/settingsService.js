import { apiFetch } from './api'

export async function getSettings() {
  return await apiFetch('/settings')
}

export async function updateSettings(payload) {
  return await apiFetch('/settings', { method: 'PUT', body: payload })
}
