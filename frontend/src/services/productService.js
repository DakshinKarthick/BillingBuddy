import { apiFetch } from './api'

function fromApi(product) {
  if (!product) return product
  const { openingStock, ...rest } = product
  return { ...rest, currentStock: openingStock }
}

function toApi(product) {
  const { currentStock, ...rest } = product
  return { ...rest, openingStock: currentStock }
}

export async function getAll() {
  const products = await apiFetch('/products')
  return products.map(fromApi).sort((a, b) => a.name.localeCompare(b.name))
}

export async function getActive() {
  const products = await getAll()
  return products.filter((p) => p.isActive)
}

export async function getById(id) {
  const products = await getAll()
  return products.find((p) => p.id === Number(id))
}

export async function search(query) {
  const q = query.trim()
  if (!q) return []
  const products = await apiFetch(`/products/search?q=${encodeURIComponent(q)}`)
  return products.map(fromApi)
}

export async function create(payload) {
  const created = await apiFetch('/products', { method: 'POST', body: toApi(payload) })
  return fromApi(created)
}

export async function update(id, payload) {
  const updated = await apiFetch(`/products/${id}`, { method: 'PUT', body: toApi(payload) })
  return fromApi(updated)
}

export async function remove(id) {
  await apiFetch(`/products/${id}`, { method: 'DELETE' })
}

export async function getLowStock() {
  const products = await apiFetch('/products/low-stock')
  return products.map(fromApi)
}

// Push the current product master out to the public StockViewer web catalog
// (Supabase). ADMIN only. Returns { published, removed, skipped }.
export async function publishToWeb() {
  return apiFetch('/catalog/publish', { method: 'POST' })
}
