import { Router } from 'express'
import jwt from 'jsonwebtoken'
import db from '../db.js'
import { encrypt, decrypt } from '../encryption.js'

const router = Router()

function auth(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1]
  if (!token) return res.status(401).json({ error: 'Unauthorized' })
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET)
    next()
  } catch {
    res.status(401).json({ error: 'Session expired. Please log in again.' })
  }
}

router.use(auth)

function toPublic(row) {
  return {
    id: row.id,
    name: row.name,
    accessKeyId: row.accessKeyId,
    secretAccessKey: decrypt(row.secretAccessKeyEnc),
    region: row.region,
    endpoint: row.endpoint ?? '',
    buckets: row.buckets ?? '',
  }
}

router.get('/', (req, res) => {
  res.json(db.getConnections(req.user.userId).map(toPublic))
})

router.post('/', (req, res) => {
  const { name, accessKeyId, secretAccessKey, region, endpoint = '', buckets = '' } = req.body ?? {}
  if (!name || !accessKeyId || !secretAccessKey || !region)
    return res.status(400).json({ error: 'name, accessKeyId, secretAccessKey and region are required.' })

  const conn = db.createConnection({
    id: crypto.randomUUID(),
    userId: req.user.userId,
    name,
    accessKeyId,
    secretAccessKeyEnc: encrypt(secretAccessKey),
    region,
    endpoint,
    buckets,
  })
  res.status(201).json(toPublic(conn))
})

router.put('/:id', (req, res) => {
  const { name, accessKeyId, secretAccessKey, region, endpoint = '', buckets = '' } = req.body ?? {}
  const existing = db.getConnection(req.params.id, req.user.userId)
  if (!existing) return res.status(404).json({ error: 'Connection not found.' })

  const updated = db.updateConnection(req.params.id, req.user.userId, {
    name, accessKeyId, secretAccessKeyEnc: encrypt(secretAccessKey), region, endpoint, buckets,
  })
  res.json(toPublic(updated))
})

router.delete('/:id', (req, res) => {
  if (!db.deleteConnection(req.params.id, req.user.userId))
    return res.status(404).json({ error: 'Connection not found.' })
  res.status(204).end()
})

export default router
