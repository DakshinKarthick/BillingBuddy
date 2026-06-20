import { db } from './db'

function sanitize(user) {
  const safe = { ...user }
  delete safe.password
  return safe
}

export function getAll() {
  return db
    .readDb()
    .users.map(sanitize)
    .sort((a, b) => a.username.localeCompare(b.username))
}

export function create(payload) {
  const data = db.readDb()
  if (data.users.some((u) => u.username.toLowerCase() === payload.username.trim().toLowerCase())) {
    throw new Error('Username already exists')
  }
  const user = { ...payload, id: db.nextId(data.users), active: true }
  data.users.push(user)
  db.writeDb(data)
  return sanitize(user)
}

export function update(id, payload, currentUserId) {
  const data = db.readDb()
  const idx = data.users.findIndex((u) => u.id === Number(id))
  if (idx === -1) throw new Error('User not found')
  if (Number(id) === currentUserId && payload.active === false) {
    throw new Error('You cannot deactivate your own account')
  }
  const next = { ...data.users[idx], ...payload, id: Number(id) }
  if (!payload.password) next.password = data.users[idx].password
  data.users[idx] = next
  db.writeDb(data)
  return sanitize(next)
}

export function remove(id, currentUserId) {
  if (Number(id) === currentUserId) throw new Error('You cannot delete your own account')
  const data = db.readDb()
  data.users = data.users.filter((u) => u.id !== Number(id))
  db.writeDb(data)
}
