import { mkdirSync } from 'node:fs'
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { createApp } from './app.ts'
import { openDb } from './db.ts'

// Render wipes its own disk on every deploy, so nothing may be kept there.
if (process.env.RENDER && !process.env.DATABASE_URL) throw new Error('Set DATABASE_URL to your Neon connection string in the Render settings, so accounts and bookings are kept.')

const folder = process.env.DATA_DIR ?? '.data/db'
if (!process.env.DATABASE_URL) mkdirSync(folder, { recursive: true })

const app = createApp(await openDb(folder))
// Built files have a new name whenever they change, so browsers can keep them.
app.use('/assets/*', async (c, next) => {
  await next()
  if (c.res.ok) c.header('Cache-Control', 'public, max-age=31536000, immutable')
})
// Everything else is checked each time, so a new version is seen at once.
app.use('*', async (c, next) => {
  await next()
  if (!c.res.headers.has('Cache-Control')) c.header('Cache-Control', 'no-cache')
})
app.use('*', serveStatic({ root: './dist' }))

const port = Number(process.env.PORT ?? 3001)
serve({ fetch: app.fetch, port }, () => console.log(`ZheeRentals is running on http://localhost:${port}`))
