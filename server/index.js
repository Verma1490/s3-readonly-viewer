import { existsSync, writeFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import crypto from 'crypto'
import dotenv from 'dotenv'
import express from 'express'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const ENV_PATH = join(ROOT, '.env')

// Auto-generate .env with secure random keys on first run
if (!existsSync(ENV_PATH)) {
  writeFileSync(
    ENV_PATH,
    [
      `ENCRYPTION_KEY=${crypto.randomBytes(32).toString('hex')}`,
      `JWT_SECRET=${crypto.randomBytes(32).toString('hex')}`,
      `PORT=3001`,
    ].join('\n') + '\n',
  )
  console.log('✓ Generated .env with secure random keys')
}

// Load env vars before any route module reads them
dotenv.config({ path: ENV_PATH })

// Dynamic imports so route modules load after dotenv.config() has run
const { default: authRouter } = await import('./routes/auth.js')
const { default: connectionsRouter } = await import('./routes/connections.js')
const { default: s3Router } = await import('./routes/s3.js')

const app = express()
const PORT = process.env.PORT || 3001

app.use(express.json())
app.use('/api/auth', authRouter)
app.use('/api/connections', connectionsRouter)
app.use('/api/s3', s3Router)

// Serve the built Vite app in production (`npm run build && npm start`)
const distPath = join(ROOT, 'dist')
if (existsSync(distPath)) {
  app.use(express.static(distPath))
  app.get('*', (_req, res) => res.sendFile(join(distPath, 'index.html')))
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`✓ S3 Browser server  →  http://localhost:${PORT}`)
  console.log(`  Other devices      →  http://<your-ip>:${PORT}`)
})
