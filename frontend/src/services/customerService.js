import { db } from './db'

export function getAll() {
  return db.readDb().customers.slice().sort((a, b) => a.name.localeCompare(b.name))
}

export function getById(id) {
  return db.readDb().customers.find((c) => c.id === Number(id))
}

export function create(payload) {
  const data = db.readDb()
  const customer = { ...payload, id: db.nextId(data.customers) }
  data.customers.push(customer)
  db.writeDb(data)
  return customer
}

export function update(id, payload) {
  const data = db.readDb()
  const idx = data.customers.findIndex((c) => c.id === Number(id))
  if (idx === -1) throw new Error('Customer not found')
  data.customers[idx] = { ...data.customers[idx], ...payload, id: Number(id) }
  db.writeDb(data)
  return data.customers[idx]
}

export function remove(id) {
  const data = db.readDb()
  const target = data.customers.find((c) => c.id === Number(id))
  if (target?.isDefault) throw new Error('The default Walk-in Customer cannot be removed')
  data.customers = data.customers.filter((c) => c.id !== Number(id))
  db.writeDb(data)
}
