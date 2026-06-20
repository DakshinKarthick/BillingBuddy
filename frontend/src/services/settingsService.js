import { db } from './db'

export function getSettings() {
  return db.readDb().settings
}

export function updateSettings(payload) {
  const data = db.readDb()
  data.settings = { ...data.settings, ...payload }
  db.writeDb(data)
  return data.settings
}
