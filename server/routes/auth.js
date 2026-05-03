import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import db from '../db.js'

const router = Router()

router.post('/register', async (req, res) => {
  const { username, password } = req.body ?? {}
  if (!username?.trim() || !password?.trim())
    return res.status(400).json({ error: 'Username and password are required.' })
  if (password.length < 4)
    return res.status(400).json({ error: 'Password must be at least 4 characters.' })

  try {
    const hash = await bcrypt.hash(password, 12)
    const user = db.createUser(username.trim(), hash)
    const token = jwt.sign({ userId: user.id, username: user.username }, process.env.JWT_SECRET, { expiresIn: '30d' })
    res.status(201).json({ token, username: user.username })
  } catch (err) {
    if (err.message === 'USERNAME_TAKEN')
      return res.status(409).json({ error: 'Username already taken.' })
    res.status(500).json({ error: 'Registration failed.' })
  }
})

router.post('/login', async (req, res) => {
  const { username, password } = req.body ?? {}
  const user = db.findUser(username)
  if (!user || !(await bcrypt.compare(password ?? '', user.passwordHash)))
    return res.status(401).json({ error: 'Invalid username or password.' })

  const token = jwt.sign({ userId: user.id, username: user.username }, process.env.JWT_SECRET, { expiresIn: '30d' })
  res.json({ token, username: user.username })
})

export default router
