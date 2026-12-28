import { mkdirSync } from 'node:fs'
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { createApp } from './app.ts'
import { openDb } from './db.ts'

const folder = process.env.DATA_DIR ?? '.data/db'
if (!process.env.DATABASE_URL) mkdirSync(folder, { recursive: true })

const app = createApp(await openDb(folder))
app.use('*', serveStatic({ root: './dist' }))

const port = Number(process.env.PORT ?? 3001)
serve({ fetch: app.fetch, port }, () => console.log(`ZheeRentals is running on http://localhost:${port}`))
