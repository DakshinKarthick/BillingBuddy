import { db } from './db'

export function getAll() {
  return db.readDb().products.slice().sort((a, b) => a.name.localeCompare(b.name))
}

export function getActive() {
  return getAll().filter((p) => p.isActive)
}

export function getById(id) {
  return db.readDb().products.find((p) => p.id === Number(id))
}

export function search(query) {
  const q = query.trim().toLowerCase()
  if (!q) return []
  return getActive().filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      p.skuCode.toLowerCase().includes(q) ||
      (p.barcode && p.barcode.includes(q)) ||
      (p.localName && p.localName.includes(q))
  )
}

export function create(payload) {
  const data = db.readDb()
  const product = { ...payload, id: db.nextId(data.products), isActive: true }
  data.products.push(product)
  db.writeDb(data)
  return product
}

export function update(id, payload) {
  const data = db.readDb()
  const idx = data.products.findIndex((p) => p.id === Number(id))
  if (idx === -1) throw new Error('Product not found')
  data.products[idx] = { ...data.products[idx], ...payload, id: Number(id) }
  db.writeDb(data)
  return data.products[idx]
}

export function remove(id) {
  const data = db.readDb()
  data.products = data.products.filter((p) => p.id !== Number(id))
  db.writeDb(data)
}

export function adjustStock(id, qtyDelta) {
  const data = db.readDb()
  const idx = data.products.findIndex((p) => p.id === Number(id))
  if (idx === -1) return
  data.products[idx].currentStock = (data.products[idx].currentStock || 0) + qtyDelta
  db.writeDb(data)
}

export function getLowStock() {
  return getActive().filter((p) => p.currentStock <= p.reorderLevel)
}
