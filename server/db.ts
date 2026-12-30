import { readFile } from 'node:fs/promises'
import { seed } from './seed.ts'

export type Query = (sql: string, params?: unknown[]) => Promise<{ rows: any[] }>
export interface Db {
  kind: 'postgres' | 'embedded'
  query: Query
  /** Runs everything `work` does, or nothing at all if it throws. */
  together<T>(work: (query: Query) => Promise<T>): Promise<T>
  close(): Promise<void>
}

const schema = () => readFile(new URL('./schema.sql', import.meta.url), 'utf8')

/** Postgres when DATABASE_URL is set, otherwise an embedded Postgres kept in `folder`. */
export async function openDb(folder?: string): Promise<Db> {
  const db = await connect(folder)
  await seed(db)
  return db
}

async function connect(folder?: string): Promise<Db> {
  if (process.env.DATABASE_URL) {
    const { default: pg } = await import('pg')
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })
    // A sleeping database drops idle connections. The pool replaces them, so just note it.
    pool.on('error', (e) => console.warn('Lost an idle database connection:', e.message))
    await pool.query(await schema())
    return {
      kind: 'postgres',
      query: (sql, params) => pool.query(sql, params),
      async together(work) {
        const client = await pool.connect()
        try {
          await client.query('BEGIN')
          const result = await work((sql, params) => client.query(sql, params))
          await client.query('COMMIT')
          client.release()
          return result
        } catch (e) {
          // If even the rollback fails, the connection is broken, so do not put it back in the pool.
          await client.query('ROLLBACK').then(() => client.release(), (broken) => client.release(broken))
          throw e
        }
      },
      close: () => pool.end(),
    }
  }
  const { PGlite } = await import('@electric-sql/pglite')
  const { btree_gist } = await import('@electric-sql/pglite/contrib/btree_gist')
  const lite = await PGlite.create({ dataDir: folder, extensions: { btree_gist } })
  await lite.exec(await schema())
  return {
    kind: 'embedded',
    query: (sql, params) => lite.query(sql, params),
    together: (work) => lite.transaction((t) => work((sql, params) => t.query(sql, params))) as never,
    close: () => lite.close(),
  }
}
