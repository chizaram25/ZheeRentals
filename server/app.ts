import { randomInt } from 'node:crypto'
import { Hono, type Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { HTTPException } from 'hono/http-exception'
import { blockedWindow, canCancel, passwordOk, PASSWORD_RULE, readAccount, readBooking, readSlot, type Booking } from '../shared/booking.ts'
import { cityOf, findCar } from '../shared/catalog.ts'
import type { Db } from './db.ts'
import { checkPassword, dummyHash, hashPassword, hashToken, newToken } from './passwords.ts'

const COOKIE = 'zr_session'
const SESSION_DAYS = 30
const LOGIN_TRIES = 8
const LOGIN_WINDOW = 15 * 60_000

interface Account { id: string; name: string; email: string }

const fail = (status: 400 | 401 | 403 | 404 | 409 | 415 | 429, message: string): never => {
  throw new HTTPException(status, { message })
}
const code = (e: unknown) => (e as { code?: string }).code

export function createApp(db: Db, { secure = process.env.NODE_ENV === 'production' } = {}) {
  const app = new Hono()
  const tries = new Map<string, { count: number; until: number }>()

  app.onError((e, c) => {
    if (e instanceof HTTPException) return c.json({ message: e.message }, e.status)
    console.error(e)
    return c.json({ message: 'Something went wrong. Please try again.' }, 500)
  })
  app.use('/api/*', bodyLimit({ maxSize: 20_000 }))
  // Browsers cannot send JSON across sites without permission, which blocks forged requests.
  app.use('/api/*', async (c, next) => {
    if (c.req.method !== 'GET' && !c.req.header('content-type')?.startsWith('application/json')) fail(415, 'Send JSON.')
    c.header('Cache-Control', 'no-store')
    await next()
  })

  const body = async (c: Context): Promise<Record<string, unknown>> => {
    const raw: unknown = await c.req.json().catch(() => null)
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : fail(400, 'Send JSON.')
  }

  async function account(c: Context): Promise<Account | null> {
    const token = getCookie(c, COOKIE)
    if (!token) return null
    const { rows } = await db.query(
      `SELECT u.id, u.name, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now()`,
      [hashToken(token)])
    return rows[0] ?? null
  }
  const signedIn = async (c: Context) => (await account(c)) ?? fail(401, 'Sign in to continue.')

  async function startSession(c: Context, user: Account) {
    const token = newToken()
    await db.query(`DELETE FROM sessions WHERE expires_at < now()`)
    await db.query(`INSERT INTO sessions VALUES ($1, $2, now() + make_interval(days => $3))`, [hashToken(token), user.id, SESSION_DAYS])
    setCookie(c, COOKIE, token, { httpOnly: true, secure, sameSite: 'Lax', path: '/', maxAge: SESSION_DAYS * 86_400 })
    return c.json(await profile(user))
  }

  async function profile(user: Account) {
    const { rows } = await db.query(`SELECT car_id FROM favourites WHERE user_id = $1`, [user.id])
    return { user: { name: user.name, email: user.email }, favourites: rows.map((r) => r.car_id as string) }
  }

  const toBooking = (r: any): Booking => ({ ...r.details, number: r.number, carId: r.car_id, total: r.total, status: r.status })

  app.get('/api/me', async (c) => {
    const user = await account(c)
    return c.json(user ? await profile(user) : { user: null, favourites: [] })
  })

  app.post('/api/signup', async (c) => {
    const input = readAccount(await body(c))
    if (typeof input === 'string') return fail(400, input)
    try {
      const { rows } = await db.query(`INSERT INTO users (email, name, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email`,
        [input.email, input.name, await hashPassword(input.password)])
      return await startSession(c, rows[0])
    } catch (e) {
      if (code(e) === '23505') return fail(409, 'There is already an account with that email. Sign in instead.')
      throw e
    }
  })

  /** Checks a password, allowing only a few tries per email. Returns the account when it is right. */
  async function verify(email: string, password: string): Promise<Account | null> {
    const now = Date.now()
    for (const [key, t] of tries) if (t.until < now) tries.delete(key)
    const attempt = tries.get(email) ?? { count: 0, until: now + LOGIN_WINDOW }
    if (attempt.count >= LOGIN_TRIES) return fail(429, 'Too many tries. Wait 15 minutes and try again.')
    tries.set(email, { ...attempt, count: attempt.count + 1 })
    const { rows } = await db.query(`SELECT * FROM users WHERE email = $1`, [email])
    const right = await checkPassword(password.slice(0, 200), rows[0]?.password_hash ?? dummyHash)
    if (!rows[0] || !right) return null
    tries.delete(email)
    return rows[0]
  }

  app.post('/api/login', async (c) => {
    const { email, password } = await body(c)
    const user = await verify(String(email ?? '').trim().toLowerCase().slice(0, 200), String(password ?? ''))
    return user ? startSession(c, user) : fail(401, 'That email and password do not match.')
  })

  app.put('/api/me', async (c) => {
    const user = await signedIn(c), name = String((await body(c)).name ?? '').trim().slice(0, 100)
    if (name.length < 2) return fail(400, 'Enter your name.')
    await db.query(`UPDATE users SET name = $1 WHERE id = $2`, [name, user.id])
    return c.json(await profile({ ...user, name }))
  })

  app.put('/api/me/password', async (c) => {
    const user = await signedIn(c), { current, next } = await body(c)
    if (typeof next !== 'string' || !passwordOk(next)) return fail(400, PASSWORD_RULE)
    if (!(await verify(user.email, String(current ?? '')))) return fail(403, 'That password is not right.')
    await db.query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [await hashPassword(next), user.id])
    // Sign out everywhere else, in case someone else knew the old password.
    await db.query(`DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2`, [user.id, hashToken(getCookie(c, COOKIE)!)])
    return c.json({ ok: true })
  })

  app.post('/api/me/delete', async (c) => {
    const user = await signedIn(c)
    if (!(await verify(user.email, String((await body(c)).password ?? '')))) return fail(403, 'That password is not right.')
    await db.query(`DELETE FROM users WHERE id = $1`, [user.id])
    deleteCookie(c, COOKIE, { path: '/' })
    return c.json({ ok: true })
  })

  app.post('/api/logout', async (c) => {
    const token = getCookie(c, COOKIE)
    if (token) await db.query(`DELETE FROM sessions WHERE token_hash = $1`, [hashToken(token)])
    deleteCookie(c, COOKIE, { path: '/' })
    return c.json({ ok: true })
  })

  app.put('/api/favourites/:car', async (c) => {
    const user = await signedIn(c), car = findCar(c.req.param('car')) ?? fail(404, 'No such car.')
    const { on } = await body(c)
    if (on) await db.query(`INSERT INTO favourites VALUES ($1, $2) ON CONFLICT DO NOTHING`, [user.id, car.id])
    else await db.query(`DELETE FROM favourites WHERE user_id = $1 AND car_id = $2`, [user.id, car.id])
    return c.json({ ok: true })
  })

  /** Which of a city's cars are taken at a time. Says nothing about who booked them. */
  app.get('/api/busy', async (c) => {
    const slot = readSlot(c.req.query())
    if (typeof slot === 'string') return fail(400, slot)
    const { from, to } = blockedWindow(slot)
    const { rows } = await db.query(
      `SELECT DISTINCT car_id FROM bookings WHERE status = 'confirmed' AND city = $3 AND blocked && tstzrange($1::timestamptz, $2::timestamptz)`,
      [from.toISOString(), to.toISOString(), cityOf(c.req.query('area') ?? '').name])
    return c.json(rows.map((r) => r.car_id))
  })

  app.get('/api/bookings', async (c) => {
    const user = await signedIn(c)
    const { rows } = await db.query(`SELECT * FROM bookings WHERE user_id = $1 ORDER BY created_at DESC`, [user.id])
    return c.json(rows.map(toBooking))
  })

  app.post('/api/bookings', async (c) => {
    const user = await signedIn(c), input = readBooking(await body(c))
    if (typeof input === 'string') return fail(400, input)
    const { total, carId, ...details } = input
    const { from, to } = blockedWindow(input)
    for (let attempt = 0; ; attempt++) {
      const number = `ZR${input.date.slice(2, 4)}${String(randomInt(1_000_000)).padStart(6, '0')}`
      try {
        const { rows } = await db.query(
          `INSERT INTO bookings (number, user_id, car_id, blocked, total, details, city)
           VALUES ($1, $2, $3, tstzrange($4::timestamptz, $5::timestamptz), $6, $7::jsonb, $8) RETURNING *`,
          [number, user.id, carId, from.toISOString(), to.toISOString(), total, JSON.stringify(details), cityOf(input.area).name])
        return c.json(toBooking(rows[0]), 201)
      } catch (e) {
        if (code(e) === '23P01') return fail(409, 'Someone has just booked this car for that time. Choose another time or car.')
        // 23505: the number is taken, so draw another. 40P01: two people collided, so try again.
        if ((code(e) !== '23505' && code(e) !== '40P01') || attempt === 4) throw e
      }
    }
  })

  app.post('/api/bookings/:number/cancel', async (c) => {
    const user = await signedIn(c)
    const { rows } = await db.query(`SELECT * FROM bookings WHERE number = $1 AND user_id = $2`, [c.req.param('number'), user.id])
    if (!rows[0]) return fail(404, 'No such booking.')
    if (!canCancel(toBooking(rows[0]))) return fail(409, 'Bookings can be cancelled online up to 48 hours before pickup.')
    const done = await db.query(`UPDATE bookings SET status = 'cancelled' WHERE number = $1 RETURNING *`, [rows[0].number])
    return c.json(toBooking(done.rows[0]))
  })

  app.get('/api/health', async (c) => {
    await db.query('SELECT 1')
    return c.json({ ok: true })
  })

  app.all('/api/*', (c) => c.json({ message: 'Not found.' }, 404))
  return app
}
