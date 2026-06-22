import { apiFetch } from './api'

export async function getAll() {
  return await apiFetch('/users')
}

export async function create(payload) {
  return await apiFetch('/users', { method: 'POST', body: payload })
}

export async function update(id, payload) {
  return await apiFetch(`/users/${id}`, { method: 'PUT', body: payload })
}

export async function remove(id) {
  return await apiFetch(`/users/${id}`, { method: 'DELETE' })
}
