import { readFile } from 'node:fs/promises'

export interface Db {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>
  close(): Promise<void>
}

const schema = () => readFile(new URL('./schema.sql', import.meta.url), 'utf8')

/** Postgres when DATABASE_URL is set, otherwise an embedded Postgres kept in `folder`. */
export async function openDb(folder?: string): Promise<Db> {
  if (process.env.DATABASE_URL) {
    const { default: pg } = await import('pg')
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })
    // A sleeping database drops idle connections. The pool replaces them, so just note it.
    pool.on('error', (e) => console.warn('Lost an idle database connection:', e.message))
    await pool.query(await schema())
    return { query: (sql, params) => pool.query(sql, params), close: () => pool.end() }
  }
  const { PGlite } = await import('@electric-sql/pglite')
  const { btree_gist } = await import('@electric-sql/pglite/contrib/btree_gist')
  const lite = await PGlite.create({ dataDir: folder, extensions: { btree_gist } })
  await lite.exec(await schema())
  return { query: (sql, params) => lite.query(sql, params), close: () => lite.close() }
}
