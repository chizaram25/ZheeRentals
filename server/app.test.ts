import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { addDays, firstDate, fromKey, toKey } from '../shared/dates.ts'
import { createApp } from './app.ts'
import { openDb, type Db } from './db.ts'

let db: Db
let app: ReturnType<typeof createApp>
beforeAll(async () => { db = await openDb(); app = createApp(db, { secure: false }) })
afterAll(() => db.close())

/** One visitor's browser: keeps its own cookie. */
function browser() {
  let cookie = ''
  return async (method: string, path: string, body?: unknown) => {
    const res = await app.request(`/api${path}`, {
      method, headers: { cookie, ...(method === 'GET' ? {} : { 'content-type': 'application/json' }) },
      body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
    })
    const set = res.headers.get('set-cookie')
    if (set) cookie = set.split(';')[0]
    return { status: res.status, data: (await res.json()) as any, set }
  }
}
const day = (n: number) => toKey(addDays(fromKey(firstDate()), n))
const booking = (over = {}) => ({
  carId: 's-class', occasion: 'wedding', date: day(10), time: '10:00', duration: '6h', extras: ['champagne'],
  name: 'Test Person', phone: '0803 123 4567', area: 'Ikoyi', address: '12 Sample Street', requests: '', payment: 'card', ...over,
})
let n = 0
async function member() {
  const call = browser(), email = `person${++n}@example.com`
  expect((await call('POST', '/signup', { name: 'Test Person', email, password: 'long enough' })).status).toBe(200)
  return { call, email }
}

describe('accounts', () => {
  it('signs up, stays signed in, signs out and back in', async () => {
    const { call, email } = await member()
    expect((await call('GET', '/me')).data.user.email).toBe(email)
    await call('POST', '/logout')
    expect((await call('GET', '/me')).data.user).toBeNull()
    expect((await call('POST', '/login', { email: email.toUpperCase(), password: 'long enough' })).status).toBe(200)
  })
  it('keeps the cookie away from scripts and never stores the password', async () => {
    const res = await browser()('POST', '/signup', { name: 'Ada', email: 'ada@example.com', password: 'my secret pass' })
    expect(res.set).toMatch(/HttpOnly.*SameSite=Lax/)
    const { rows } = await db.query(`SELECT * FROM users WHERE email = 'ada@example.com'`)
    expect(JSON.stringify([rows, res.data])).not.toContain('my secret pass')
  })
  it('refuses a second account, a short password and a wrong password', async () => {
    const { email } = await member(), call = browser()
    expect((await call('POST', '/signup', { name: 'Two', email, password: 'long enough' })).status).toBe(409)
    expect((await call('POST', '/signup', { name: 'Two', email: 'two@example.com', password: 'short' })).status).toBe(400)
    expect((await call('POST', '/login', { email, password: 'wrong one' })).status).toBe(401)
  })
  it('locks an email after eight wrong tries', async () => {
    const { email } = await member(), call = browser()
    for (let i = 0; i < 8; i++) await call('POST', '/login', { email, password: 'nope nope' })
    expect((await call('POST', '/login', { email, password: 'long enough' })).status).toBe(429)
  })
  it('renames, changes the password and signs out other devices', async () => {
    const { call, email } = await member(), phone = browser()
    await phone('POST', '/login', { email, password: 'long enough' })
    expect((await call('PUT', '/me', { name: 'New Name' })).data.user.name).toBe('New Name')
    expect((await call('PUT', '/me/password', { current: 'wrong one', next: 'another one' })).status).toBe(403)
    expect((await call('PUT', '/me/password', { current: 'long enough', next: 'another one' })).status).toBe(200)
    expect((await call('GET', '/me')).data.user.name).toBe('New Name')
    expect((await phone('GET', '/me')).data.user).toBeNull()
    expect((await phone('POST', '/login', { email, password: 'another one' })).status).toBe(200)
  })
  it('deletes an account with its bookings, which frees the car', async () => {
    const { call, email } = await member(), other = await member()
    await call('POST', '/bookings', booking({ date: day(40) }))
    expect((await call('POST', '/me/delete', { password: 'wrong one' })).status).toBe(403)
    expect((await call('POST', '/me/delete', { password: 'long enough' })).status).toBe(200)
    expect((await call('POST', '/login', { email, password: 'long enough' })).status).toBe(401)
    expect((await other.call('POST', '/bookings', booking({ date: day(40) }))).status).toBe(201)
  })
  it('refuses requests that are not JSON', async () => {
    expect((await app.request('/api/logout', { method: 'POST' })).status).toBe(415)
  })
})

describe('bookings', () => {
  it('needs an account', async () => expect((await browser()('POST', '/bookings', booking())).status).toBe(401))
  it('works out the price itself', async () => {
    const { call } = await member()
    const { status, data } = await call('POST', '/bookings', booking({ total: 1, date: day(1) }))
    expect([status, data.total]).toEqual([201, 245000 * 0.8 + 150000 + 20000])
  })
  it('gives the car to only one of ten people who book at the same moment', async () => {
    const people = await Promise.all(Array.from({ length: 10 }, member))
    const results = await Promise.all(people.map((p) => p.call('POST', '/bookings', booking({ date: day(3) }))))
    expect(results.map((r) => r.status).sort()).toEqual([201, ...Array(9).fill(409)])
  })
  it('keeps the car for two hours after the hire, then frees it', async () => {
    const { call } = await member()
    const at = (time: string) => call('POST', '/bookings', booking({ date: day(5), time, duration: '3h' }))
    expect((await at('08:00')).status).toBe(201) // back at 11:00, ready at 13:00
    expect((await at('12:30')).status).toBe(409)
    expect((await at('13:00')).status).toBe(201)
  })
  it('lists busy cars for a time', async () => {
    const { call } = await member()
    await call('POST', '/bookings', booking({ carId: 'a8', occasion: 'vip', date: day(7) }))
    const busy = async (time: string) => (await browser()('GET', `/busy?date=${day(7)}&time=${time}&duration=3h`)).data
    expect(await busy('12:00')).toEqual(['a8'])
    expect(await busy('18:00')).toEqual([])
  })
  it('gives each city its own cars', async () => {
    const { call } = await member(), at = (area: string) => call('POST', '/bookings', booking({ date: day(45), area }))
    expect((await at('Ikoyi')).status).toBe(201)
    expect((await at('Maitama')).status).toBe(201)
    expect((await at('Old GRA')).status).toBe(201)
    expect((await at('Garki')).status).toBe(409)
    await call('POST', '/bookings', booking({ carId: 'a8', occasion: 'vip', date: day(45), area: 'Woji' }))
    const busy = async (area: string) => (await call('GET', `/busy?${new URLSearchParams({ date: day(45), time: '10:00', duration: '3h', area })}`)).data.sort()
    expect(await busy('Yaba')).toEqual(['s-class'])
    expect(await busy('D-Line')).toEqual(['a8', 's-class'])
  })
  it('refuses bad requests', async () => {
    const { call } = await member()
    for (const bad of [{ date: '2020-01-01' }, { date: 'x' }, { time: '03:00' }, { duration: '9h' }, { carId: 'tank' }, { phone: '12' }, { area: 'Mars' },
      { carId: 'ghost', occasion: 'graduation' }, { payment: 'gold' }])
      expect((await call('POST', '/bookings', booking({ date: day(20), ...bad }))).status, JSON.stringify(bad)).toBe(400)
  })
  it('shows and cancels only your own bookings, and cancelling frees the car', async () => {
    const mine = await member(), other = await member()
    const { number } = (await mine.call('POST', '/bookings', booking({ date: day(30) }))).data
    expect((await other.call('GET', '/bookings')).data).toEqual([])
    expect((await other.call('POST', `/bookings/${number}/cancel`)).status).toBe(404)
    expect((await mine.call('POST', `/bookings/${number}/cancel`)).data.status).toBe('cancelled')
    expect((await other.call('POST', '/bookings', booking({ date: day(30) }))).status).toBe(201)
  })
  it('does not cancel within 48 hours of pickup', async () => {
    const { call } = await member()
    const { number } = (await call('POST', '/bookings', booking({ carId: 'v-class', date: day(0), time: '07:00' }))).data
    expect((await call('POST', `/bookings/${number}/cancel`)).status).toBe(409)
  })
})

it('saves favourites to the account', async () => {
  const { call } = await member()
  await call('PUT', '/favourites/ghost', { on: true })
  await call('PUT', '/favourites/a8', { on: true })
  await call('PUT', '/favourites/a8', { on: false })
  expect((await call('GET', '/me')).data.favourites).toEqual(['ghost'])
})
