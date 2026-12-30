import { randomInt } from 'node:crypto'
import { Hono, type Context } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { HTTPException } from 'hono/http-exception'
import { blockedWindow, canCancel, passwordOk, PASSWORD_RULE, readAccount, readBooking, readDraft, readSlot, type Booking } from '../shared/booking.ts'
import { cityOf } from '../shared/catalog.ts'
import { allChecked, checks as allChecks, maxCars, readCar, readCompany, readProof, type Garage } from '../shared/company.ts'
import { naira } from '../shared/pricing.ts'
import { addCar, applicants, carsOfCompany, catalogue, checkAgain, companyOfUser, hasHires, loadLists, offered, saveCompany, saveProof, updateCar } from './companies.ts'
import type { Db } from './db.ts'
import { checkPassword, dummyHash, hashPassword, hashToken, newToken } from './passwords.ts'

const COOKIE = 'zr_session'
const SESSION_DAYS = 30
const LOGIN_TRIES = 8
/** Photos kept in memory, so that most visits do not fetch them from the database again. */
const PHOTOS_KEPT = 60

interface Account { id: string; name: string; email: string }

const fail = (status: 400 | 401 | 403 | 404 | 409 | 415 | 429, message: string): never => {
  throw new HTTPException(status, { message })
}
const code = (e: unknown) => (e as { code?: string }).code

/** `ownerEmail` is the account that approves new rental companies. */
export function createApp(db: Db, { secure = process.env.NODE_ENV === 'production', ownerEmail = process.env.OWNER_EMAIL ?? '' } = {}) {
  const owns = (user: Account) => user.email === ownerEmail.trim().toLowerCase()
  const app = new Hono()
  const photos = new Map<string, Uint8Array<ArrayBuffer>>()

  app.onError((e, c) => {
    if (e instanceof HTTPException) return c.json({ message: e.message }, e.status)
    console.error(e)
    return c.json({ message: 'Something went wrong. Please try again.' }, 500)
  })
  // Only the car form carries photos, so only it may be large.
  const small = bodyLimit({ maxSize: 20_000 }), large = bodyLimit({ maxSize: 1_700_000 })
  app.use('/api/*', (c, next) => (c.req.path.startsWith('/api/company/cars') ? large : small)(c, next))
  // Browsers cannot send JSON across sites without permission, which blocks forged requests.
  app.use('/api/*', async (c, next) => {
    if (c.req.method !== 'GET' && !c.req.header('content-type')?.startsWith('application/json')) fail(415, 'Send JSON.')
    c.header('Cache-Control', 'no-store')
    await next()
  })
  // These check what they are sent against the cities and prices, which can change in the database at any time.
  for (const path of ['/api/busy', '/api/bookings', '/api/draft', '/api/company', '/api/company/*'])
    app.use(path, async (_, next) => { await loadLists(db); await next() })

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
    const { rows: [draft] } = await db.query(`SELECT details FROM drafts WHERE user_id = $1`, [user.id])
    return {
      user: { name: user.name, email: user.email }, favourites: rows.map((r) => r.car_id as string),
      company: (await companyOfUser(db, user.id))?.name ?? null, owner: owns(user), draft: draft?.details ?? null,
    }
  }

  const toBooking = (r: any): Booking => ({ ...r.details, number: r.number, carId: r.car_id, total: r.total, status: r.status, ...(r.company_phone && { companyPhone: r.company_phone }), ...(r.plate && { plate: r.plate }) })
  /** Bookings with the company's phone number and the number plate, when the company is a real one. */
  const BOOKINGS = `SELECT b.*, o.phone AS company_phone, c.plate FROM bookings b LEFT JOIN cars c ON c.id = b.car_id LEFT JOIN companies o ON o.id = c.company_id`

  const fullBooking = async (number: string) => toBooking((await db.query(`${BOOKINGS} WHERE b.number = $1`, [number])).rows[0])

  app.get('/api/me', async (c) => {
    const user = await account(c)
    return c.json(user ? await profile(user) : { user: null, favourites: [], company: null, owner: false, draft: null })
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
    await db.query(`DELETE FROM login_tries WHERE until < now()`)
    const { rows: [{ count }] } = await db.query(`INSERT INTO login_tries AS t VALUES ($1, 1, now() + interval '15 minutes')
      ON CONFLICT (email) DO UPDATE SET count = least(t.count + 1, 1000) RETURNING count`, [email])
    if (count > LOGIN_TRIES) return fail(429, 'Too many tries. Wait 15 minutes and try again.')
    const { rows } = await db.query(`SELECT * FROM users WHERE email = $1`, [email])
    const right = await checkPassword(password.slice(0, 200), rows[0]?.password_hash ?? dummyHash)
    if (!rows[0] || !right) return null
    await db.query(`DELETE FROM login_tries WHERE email = $1`, [email])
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
    const company = await companyOfUser(db, user.id)
    if (company && (await hasHires(db, company.id))) return fail(409, 'Your company still has bookings to finish. You can delete the account after the last one.')
    await db.query(`DELETE FROM users WHERE id = $1`, [user.id])
    photos.clear()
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
    const user = await signedIn(c), id = c.req.param('car'), { on } = await body(c)
    if (on && !(await offered(db, id))) return fail(404, 'No such car.')
    if (on) await db.query(`INSERT INTO favourites VALUES ($1, $2) ON CONFLICT DO NOTHING`, [user.id, id])
    else await db.query(`DELETE FROM favourites WHERE user_id = $1 AND car_id = $2`, [user.id, id])
    return c.json({ ok: true })
  })

  /** Keeps an unfinished booking with the account, so it can be finished later or on another device. */
  app.put('/api/draft', async (c) => {
    const user = await signedIn(c), draft = readDraft(await body(c))
    await db.query(`INSERT INTO drafts (user_id, details) VALUES ($1, $2::jsonb) ON CONFLICT (user_id) DO UPDATE SET details = $2::jsonb, saved_at = now()`, [user.id, JSON.stringify(draft)])
    return c.json({ ok: true })
  })

  /** Which cars are taken at a time. Says nothing about who booked them. */
  app.get('/api/busy', async (c) => {
    const slot = readSlot(c.req.query())
    if (typeof slot === 'string') return fail(400, slot)
    const { from, to } = blockedWindow(slot)
    const { rows } = await db.query(
      `SELECT DISTINCT car_id FROM bookings WHERE status = 'confirmed' AND blocked && tstzrange($1::timestamptz, $2::timestamptz)`,
      [from.toISOString(), to.toISOString()])
    return c.json(rows.map((r) => r.car_id))
  })

  app.get('/api/bookings', async (c) => {
    const user = await signedIn(c)
    const { rows } = await db.query(`${BOOKINGS} WHERE b.user_id = $1 ORDER BY b.created_at DESC`, [user.id])
    return c.json(rows.map(toBooking))
  })

  app.post('/api/bookings', async (c) => {
    const user = await signedIn(c), raw = await body(c), input = readBooking(raw, await offered(db, String(raw.carId ?? '')))
    if (typeof input === 'string') return fail(400, input)
    // A company may have changed its price while the visitor was filling in the form.
    if (typeof raw.seen === 'number' && raw.seen !== input.total) return fail(409, `The price of this car has just changed. The total is now ${naira(input.total)}. Check it and confirm again.`)
    const { total, carId, ...details } = input
    const { from, to } = blockedWindow(input)
    for (let attempt = 0; ; attempt++) {
      const number = `ZR${input.date.slice(2, 4)}${String(randomInt(1_000_000)).padStart(6, '0')}`
      try {
        const { rows } = await db.query(
          `INSERT INTO bookings (number, user_id, car_id, blocked, total, details, city)
           VALUES ($1, $2, $3, tstzrange($4::timestamptz, $5::timestamptz), $6, $7::jsonb, $8) RETURNING *`,
          [number, user.id, carId, from.toISOString(), to.toISOString(), total, JSON.stringify(details), cityOf(input.area).name])
        return c.json(await fullBooking(rows[0].number), 201)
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
    await db.query(`UPDATE bookings SET status = 'cancelled' WHERE number = $1`, [rows[0].number])
    return c.json(await fullBooking(rows[0].number))
  })

  /** Every company and car, with the cities, prices and offers. */
  app.get('/api/catalog', async (c) => c.json(await catalogue(db)))

  app.get('/api/photos/:id', async (c) => {
    const id = c.req.param('id')
    let photo = photos.get(id)
    if (!photo) {
      const { rows } = await db.query(`SELECT jpeg FROM car_photos WHERE id::text = $1`, [id])
      if (!rows[0]) return fail(404, 'No such photo.')
      photo = new Uint8Array(rows[0].jpeg)
      if (photos.size >= PHOTOS_KEPT) photos.delete(photos.keys().next().value!)
      photos.set(id, photo)
    }
    // A photo never changes: a new one gets a new address.
    return c.body(photo, 200, {
      'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=31536000, immutable',
    })
  })

  // A company's own pages. Everything is looked up from the signed-in account, never from an id in the request.
  const ownCompany = async (c: Context) => (await companyOfUser(db, (await signedIn(c)).id)) ?? fail(404, 'Add your company first.')

  async function garage(userId: string): Promise<Garage> {
    const company = await companyOfUser(db, userId)
    if (!company) return { company, cars: [], bookings: [] }
    const { rows } = await db.query(`${BOOKINGS} WHERE o.id = $1`, [company.id])
    return { company, cars: await carsOfCompany(db, company.id), bookings: rows.map(toBooking) }
  }

  app.get('/api/company', async (c) => c.json(await garage((await signedIn(c)).id)))

  app.put('/api/company', async (c) => {
    const user = await signedIn(c), raw = await body(c), old = await companyOfUser(db, user.id)
    const input = readCompany(old ? { ...raw, city: old.city } : raw)
    if (typeof input === 'string') return fail(400, input)
    await saveCompany(db, user.id, input)
    if (old && (old.name !== input.name || old.phone !== input.phone)) await checkAgain(db, old.id)
    return c.json(await garage(user.id))
  })

  app.put('/api/company/proof', async (c) => {
    const company = await ownCompany(c), proof = readProof(await body(c))
    if (typeof proof === 'string') return fail(400, proof)
    await saveProof(db, company.id, proof)
    return c.json({ ok: true })
  })

  app.post('/api/company/cars', async (c) => {
    const company = await ownCompany(c), input = readCar(await body(c)), max = maxCars(company.status)
    if (typeof input === 'string') return fail(400, input)
    if (!(await addCar(db, company.id, input, max)))
      return fail(409, company.status === 'live' ? `You can list up to ${max} cars.` : `You can add ${max} cars now, and more once your company is approved.`)
    return c.json({ ok: true }, 201)
  })

  app.put('/api/company/cars/:id', async (c) => {
    const company = await ownCompany(c), input = readCar(await body(c))
    if (typeof input === 'string') return fail(400, input)
    const changed = await updateCar(db, company.id, c.req.param('id'), input)
    photos.clear() // some may have been taken away
    return changed ? c.json({ ok: true }) : fail(404, 'No such car.')
  })

  /** Hides a car from customers, or shows it again. Bookings already made stay. */
  app.post('/api/company/cars/:id/hidden', async (c) => {
    const company = await ownCompany(c), { hidden } = await body(c)
    const { rows } = await db.query(`UPDATE cars SET hidden = $3 WHERE id = $1 AND company_id = $2 RETURNING id`, [c.req.param('id'), company.id, hidden === true])
    return rows[0] ? c.json({ ok: true }) : fail(404, 'No such car.')
  })

  app.post('/api/company/cars/:id/delete', async (c) => {
    const company = await ownCompany(c), id = c.req.param('id')
    if (await hasHires(db, company.id, id)) return fail(409, 'This car still has a booking to finish. Hide it to stop new bookings.')
    const { rows } = await db.query(`DELETE FROM cars WHERE id = $1 AND company_id = $2 RETURNING id`, [id, company.id])
    photos.clear()
    return rows[0] ? c.json({ ok: true }) : fail(404, 'No such car.')
  })

  // The site owner's page.
  const asOwner = async (c: Context) => { if (!owns(await signedIn(c))) fail(403, 'Only the site owner can do that.') }

  app.get('/api/owner/companies', async (c) => {
    await asOwner(c)
    return c.json(await applicants(db))
  })

  /** Saves the owner's checks, or the note for the company, or puts it on or off the site. */
  app.put('/api/owner/companies/:id', async (c) => {
    await asOwner(c)
    const raw = await body(c), id = c.req.param('id')
    const { rows: [old] } = await db.query(`SELECT * FROM companies WHERE id = $1`, [id])
    if (!old) return fail(404, 'No such company.')
    const wanted = raw.checks
    const done: string[] = Array.isArray(wanted) ? allChecks.map((x) => x.id).filter((x) => wanted.includes(x)) : old.checks
    const note = typeof raw.note === 'string' ? raw.note.trim().slice(0, 300) : old.note
    let status = raw.status === 'live' || raw.status === 'paused' ? raw.status : old.status
    if (raw.status === 'live' && (!old.cac || !allChecked(done))) return fail(409, 'Finish every check before you approve this company.')
    if (status === 'live' && !allChecked(done)) status = 'waiting' // a check was taken back
    // Only if the company has not changed its details since the owner looked at them.
    const { rows } = await db.query(`UPDATE companies SET status = $2, checks = $3, note = $4
      WHERE id = $1 AND ($5::text IS NULL OR concat_ws('|', name, phone, cac, legal_name, address, contact) = $5::text) RETURNING id`,
      [id, status, done, note, typeof raw.seen === 'string' ? raw.seen : null])
    return rows[0] ? c.json({ ok: true }) : fail(409, 'The company has just changed its details. Look at them again first.')
  })

  app.put('/api/owner/cars/:id', async (c) => {
    await asOwner(c)
    const { checked, plate } = await body(c)
    const { rows } = await db.query(`UPDATE cars SET checked = $2 WHERE id = $1 AND plate = $3 AND plate <> '' RETURNING id`, [c.req.param('id'), checked === true, String(plate ?? '')])
    return rows[0] ? c.json({ ok: true }) : fail(409, 'The number plate has just changed. Look at the car again first.')
  })

  app.get('/api/health', async (c) => {
    await db.query('SELECT 1')
    return c.json({ ok: true, database: db.kind })
  })

  app.all('/api/*', (c) => c.json({ message: 'Not found.' }, 404))
  return app
}
