import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const DATA_DIR = join(ROOT, 'data')
const DB_PATH = join(DATA_DIR, 'db.json')

mkdirSync(DATA_DIR, { recursive: true })

function read() {
  if (!existsSync(DB_PATH)) return { users: [], connections: [] }
  return JSON.parse(readFileSync(DB_PATH, 'utf8'))
}

function save(data) {
  writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf8')
}

export default {
  // ── Users ──────────────────────────────────────────────────────────
  findUser(username) {
    return read().users.find(u => u.username === username) ?? null
  },

  createUser(username, passwordHash) {
    const data = read()
    if (data.users.find(u => u.username === username)) throw new Error('USERNAME_TAKEN')
    const user = { id: crypto.randomUUID(), username, passwordHash, createdAt: new Date().toISOString() }
    data.users.push(user)
    save(data)
    return user
  },

  // ── Connections ────────────────────────────────────────────────────
  getConnections(userId) {
    return read().connections
      .filter(c => c.userId === userId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  },

  getConnection(id, userId) {
    return read().connections.find(c => c.id === id && c.userId === userId) ?? null
  },

  createConnection(conn) {
    const data = read()
    const entry = { ...conn, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
    data.connections.push(entry)
    save(data)
    return entry
  },

  updateConnection(id, userId, fields) {
    const data = read()
    const idx = data.connections.findIndex(c => c.id === id && c.userId === userId)
    if (idx === -1) return null
    data.connections[idx] = { ...data.connections[idx], ...fields, updatedAt: new Date().toISOString() }
    save(data)
    return data.connections[idx]
  },

  deleteConnection(id, userId) {
    const data = read()
    const before = data.connections.length
    data.connections = data.connections.filter(c => !(c.id === id && c.userId === userId))
    if (data.connections.length === before) return false
    save(data)
    return true
  },
}
