import { apiFetch } from './api'

export async function getAll() {
  return await apiFetch('/customers')
}

export async function getById(id) {
  const all = await getAll()
  return all.find((c) => c.id === Number(id))
}

export async function create(payload) {
  return await apiFetch('/customers', { method: 'POST', body: payload })
}

export async function update(id, payload) {
  return await apiFetch(`/customers/${id}`, { method: 'PUT', body: payload })
}

export async function remove(id) {
  return await apiFetch(`/customers/${id}`, { method: 'DELETE' })
}
