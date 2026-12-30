import { readFile } from 'node:fs/promises'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { addDays, firstDate, fromKey, toKey } from '../shared/dates.ts'
import { createApp } from './app.ts'
import { openDb, type Db } from './db.ts'
import { seed } from './seed.ts'

let db: Db
let app: ReturnType<typeof createApp>
beforeAll(async () => { db = await openDb(); app = createApp(db, { secure: false, ownerEmail: 'Owner@example.com' }) })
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
  it('keeps counting wrong tries after a restart', async () => {
    const { email } = await member(), call = browser()
    for (let i = 0; i < 8; i++) await call('POST', '/login', { email, password: 'nope nope' })
    const res = await createApp(db, { secure: false }).request('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: 'long enough' }) })
    expect(res.status).toBe(429)
    await db.query(`UPDATE login_tries SET until = now() - interval '1 minute' WHERE email = $1`, [email])
    expect((await call('POST', '/login', { email, password: 'long enough' })).status).toBe(200)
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
  it('only books a car in the city its company is in', async () => {
    const { call } = await member(), at = (area: string, over = {}) => call('POST', '/bookings', booking({ carId: 'ghost', date: day(45), area, ...over }))
    expect((await at('Ikoyi')).status).toBe(201)
    for (const area of ['Maitama', 'Old GRA']) {
      expect((await at(area)).data.message).toMatch(/only be booked in Lagos/) // taken in Lagos
      expect((await at(area, { date: day(60) })).status).toBe(400) // and when it is free
    }
    expect((await at('Yaba')).status).toBe(409)
    expect((await at('Maitama', { carId: 'ghost-abuja' })).status).toBe(201) // an Abuja company's own Ghost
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

describe('unfinished bookings', () => {
  it('follow the account to another device, tidied', async () => {
    const { call, email } = await member(), phone = browser()
    expect((await browser()('PUT', '/draft', {})).status).toBe(401)
    expect((await call('GET', '/me')).data.draft).toBeNull()
    await call('PUT', '/draft', { carId: 'ghost', occasion: 'wedding', date: day(4), time: '09:00', extras: ['carpet', 'nonsense'], area: 'Mars', isAdmin: true })
    const { draft } = (await phone('POST', '/login', { email, password: 'long enough' })).data
    expect(draft).toMatchObject({ carId: 'ghost', occasion: 'wedding', date: day(4), time: '09:00', duration: '6h', extras: ['carpet'], area: 'Victoria Island' })
    expect(draft).not.toHaveProperty('isAdmin')
  })
})

describe('what the site opens with', () => {
  const catalog = async () => (await browser()('GET', '/catalog')).data
  it('comes from the database, photos included', async () => {
    const all = await catalog()
    expect([all.cities.length, all.occasions.length, all.durations.length, all.extras.length, all.offers.length, all.serviceFee]).toEqual([3, 4, 4, 4, 2, 20000])
    expect(all.companies.filter((c: any) => !c.checked).map((c: any) => c.id)).toEqual(['tidewater', 'palmview', 'motorcade', 'zuma', 'savannah', 'creekside', 'rivergate'])
    const ghost = all.cars.find((c: any) => c.id === 'ghost')
    expect(ghost.photos.map((p: any) => p.alt)).toEqual(['White Rolls-Royce Ghost between brick buildings', 'The front half of the Ghost from the side'])
    const photo = await app.request(ghost.photos[0].src)
    expect([photo.status, (await photo.arrayBuffer()).byteLength]).toEqual([200, (await readFile('samples/photos/ghost-alley.jpg')).length])
  })
  it('prices bookings from the database as it is now', async () => {
    const { call } = await member()
    await db.query(`UPDATE extras SET price = 1000 WHERE id = 'champagne'`)
    await db.query(`UPDATE cars SET day_rate = 100000 WHERE id = 'range-rover'`)
    const { data } = await call('POST', '/bookings', booking({ carId: 'range-rover', date: day(12), duration: 'day' }))
    expect(data.total).toBe(100000 * 0.8 + 1000 + 20000)
    await db.query(`UPDATE extras SET price = 150000 WHERE id = 'champagne'`)
  })
  it('is only put in once, so a deleted sample stays deleted', async () => {
    await db.query(`DELETE FROM companies WHERE id = 'savannah'`)
    await seed(db)
    const all = await catalog()
    expect(all.companies.some((c: any) => c.id === 'savannah') || all.cars.some((c: any) => c.id === '7-series-abuja')).toBe(false)
    expect(all.companies.some((c: any) => c.id === 'zuma')).toBe(true)
  })
})

describe('rental companies', () => {
  const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ=='
  const details = { name: 'Test Prestige Cars', city: 'Abuja', area: 'Jabi', phone: '0803 000 0000', about: 'Cars for every occasion.' }
  const prado = (over = {}) => ({ name: 'Toyota Prado', body: 'SUV', seats: 7, dayRate: 300000, blurb: 'Silver, with three rows of seats.', features: [], occasions: ['vip', 'wedding'], photos: [JPEG], plate: 'kja 123 ab', ...over })
  const proof = { cac: 'rc 1234567', legalName: 'Test Prestige Limited', address: '1 Sample Road, Jabi', contact: 'Test Manager' }
  const ALL = ['cac', 'phone', 'identity', 'place']
  const owner = browser()
  beforeAll(async () => { await owner('POST', '/signup', { name: 'Site Owner', email: 'owner@example.com', password: 'long enough' }) })

  /** A company with one car, approved unless `status` says otherwise. */
  async function joined(status: 'live' | 'waiting' = 'live', over = {}) {
    const m = await member()
    const { company } = (await m.call('PUT', '/company', { ...details, ...over })).data
    expect((await m.call('POST', '/company/cars', prado())).status).toBe(201)
    expect((await m.call('PUT', '/company/proof', proof)).status).toBe(200)
    const added = (await m.call('GET', '/company')).data.cars[0]
    if (status === 'live') {
      expect((await owner('PUT', `/owner/companies/${company.id}`, { status, checks: ALL })).status).toBe(200)
      expect((await owner('PUT', `/owner/cars/${added.id}`, { checked: true, plate: added.plate })).status).toBe(200)
    }
    const car = (await m.call('GET', '/company')).data.cars[0]
    return { ...m, company, car }
  }
  const shown = async (id: string) => (await browser()('GET', '/catalog')).data.cars.some((c: any) => c.id === id)
  const hire = (carId: string, n: number, over = {}) => booking({ carId, occasion: 'vip', date: day(n), area: 'Garki', extras: [], ...over })

  it('are hidden and cannot be booked until the owner approves them', async () => {
    const { car, company, call } = await joined('waiting'), customer = await member()
    expect(await shown(car.id)).toBe(false)
    expect((await customer.call('POST', '/bookings', hire(car.id, 100))).status).toBe(400)
    for (const someone of [call, customer.call, browser()]) {
      expect([401, 403]).toContain((await someone('PUT', `/owner/companies/${company.id}`, { status: 'live' })).status)
      expect([401, 403]).toContain((await someone('GET', '/owner/companies')).status)
    }
    expect((await owner('PUT', `/owner/companies/${company.id}`, { status: 'live' })).status).toBe(409) // nothing checked
    expect((await owner('PUT', `/owner/companies/${company.id}`, { status: 'live', checks: ALL.slice(1) })).status).toBe(409)
    expect((await owner('PUT', `/owner/companies/${company.id}`, { status: 'live', checks: ALL })).status).toBe(200)
    expect(await shown(car.id)).toBe(false) // its number plate has not been checked
    expect((await customer.call('PUT', `/owner/cars/${car.id}`, { checked: true, plate: car.plate })).status).toBe(403)
    await owner('PUT', `/owner/cars/${car.id}`, { checked: true, plate: car.plate })
    expect(await shown(car.id)).toBe(true)
    expect((await customer.call('POST', '/bookings', hire(car.id, 100))).status).toBe(201)
    await owner('PUT', `/owner/companies/${company.id}`, { status: 'paused' })
    expect(await shown(car.id)).toBe(false)
  })
  it('see the bookings for their own cars, and customers see their phone number', async () => {
    const a = await joined(), b = await joined(), customer = await member()
    const { data } = await customer.call('POST', '/bookings', hire(a.car.id, 101))
    expect([data.carName, data.companyName, data.total]).toEqual(['Toyota Prado', details.name, 300000 * .7 + 50000 + 20000])
    expect((await a.call('GET', '/company')).data.bookings).toMatchObject([{ number: data.number, phone: '0803 123 4567', address: '12 Sample Street' }])
    expect((await b.call('GET', '/company')).data.bookings).toEqual([])
    expect((await customer.call('GET', '/bookings')).data[0].companyPhone).toBe(details.phone)
    expect((await customer.call('GET', '/bookings')).data[0].plate).toBe('KJA-123AB')
    const open = JSON.stringify((await browser()('GET', '/catalog')).data)
    for (const secret of [details.phone, 'KJA-123AB', 'RC1234567', proof.address, proof.contact]) expect(open).not.toContain(secret)
  })
  it('only take bookings in their own city, one at a time', async () => {
    const { car } = await joined(), one = await member(), two = await member()
    expect((await one.call('POST', '/bookings', hire(car.id, 102, { area: 'Ikoyi' }))).data.message).toMatch(/only be booked in Abuja/)
    expect((await one.call('POST', '/bookings', hire(car.id, 102))).status).toBe(201)
    expect((await two.call('POST', '/bookings', hire(car.id, 102))).status).toBe(409)
  })
  it('cannot touch the cars of another company', async () => {
    const a = await joined(), b = await joined()
    expect((await b.call('PUT', `/company/cars/${a.car.id}`, prado({ dayRate: 20000 }))).status).toBe(404)
    expect((await b.call('POST', `/company/cars/${a.car.id}/hidden`, { hidden: true })).status).toBe(404)
    expect((await b.call('POST', `/company/cars/${a.car.id}/delete`)).status).toBe(404)
    expect((await b.call('PUT', `/company/cars/${b.car.id}`, prado({ photos: [a.car.photos[0].src] }))).status).toBe(500) // not their photo
    expect((await b.call('GET', '/company')).data.cars[0].photos).toEqual(b.car.photos) // and nothing was lost
    expect((await a.call('GET', '/company')).data.cars[0]).toEqual(a.car)
  })
  it('change a car, its price and its photos', async () => {
    const { call, car } = await joined(), customer = await member(), old = car.photos[0].src
    expect((await call('PUT', `/company/cars/${car.id}`, prado({ dayRate: 400000, photos: [JPEG, old] }))).status).toBe(200)
    const [next] = (await call('GET', '/company')).data.cars
    expect([next.dayRate, next.photos.length, next.photos[1].src]).toEqual([400000, 2, old])
    const late = await customer.call('POST', '/bookings', { ...hire(car.id, 103), seen: 300000 * .7 + 70000 })
    expect([late.status, late.data.message]).toEqual([409, expect.stringContaining('350,000')])
    const photo = await app.request(old)
    expect([photo.headers.get('content-type'), photo.headers.get('x-content-type-options')]).toEqual(['image/jpeg', 'nosniff'])
    expect(photo.headers.get('cache-control')).toContain('immutable')
    expect(Buffer.from(await photo.arrayBuffer()).toString('base64')).toBe(JPEG.split(',')[1])
    await call('PUT', `/company/cars/${car.id}`, prado({ photos: [next.photos[0].src] }))
    expect((await app.request(old)).status).toBe(404)
  })
  it('can hide a car, but not delete it or the account while a hire is due', async () => {
    const { call, car } = await joined(), customer = await member()
    const { number } = (await customer.call('POST', '/bookings', hire(car.id, 104))).data
    await call('POST', `/company/cars/${car.id}/hidden`, { hidden: true })
    expect(await shown(car.id)).toBe(false)
    expect((await customer.call('POST', '/bookings', hire(car.id, 110))).status).toBe(400)
    expect((await call('POST', `/company/cars/${car.id}/delete`)).status).toBe(409)
    expect((await call('POST', '/me/delete', { password: 'long enough' })).status).toBe(409)
    await customer.call('POST', `/bookings/${number}/cancel`)
    expect((await call('POST', `/company/cars/${car.id}/delete`)).status).toBe(200)
    expect((await customer.call('GET', '/bookings')).data[0]).toMatchObject({ carName: 'Toyota Prado', companyName: details.name })
    expect((await call('POST', '/me/delete', { password: 'long enough' })).status).toBe(200)
  })
  it('are checked again after a change that matters', async () => {
    const { call, car } = await joined(), state = async () => (await call('GET', '/company')).data
    await call('PUT', `/company/cars/${car.id}`, prado({ dayRate: 310000 }))
    expect(await shown(car.id)).toBe(true) // a new price is fine
    await call('PUT', `/company/cars/${car.id}`, prado({ plate: 'ABC-999XY' }))
    expect([(await state()).cars[0].checked, await shown(car.id)]).toEqual([false, false])
    await owner('PUT', `/owner/cars/${car.id}`, { checked: true, plate: car.plate }) // the owner was looking at the old plate
    expect(await shown(car.id)).toBe(false)
    await call('PUT', '/company', { ...details, about: 'A new description of us.' })
    expect((await state()).company.status).toBe('live')
    await call('PUT', '/company', { ...details, phone: '0809 999 9999' })
    expect((await state()).company.status).toBe('waiting')
  })
  it('cannot get out of being taken off the site', async () => {
    const { call, company } = await joined()
    await owner('PUT', `/owner/companies/${company.id}`, { status: 'paused' })
    await call('PUT', '/company/proof', proof)
    await call('PUT', '/company', { ...details, name: 'Another Name' })
    expect((await call('GET', '/company')).data.company.status).toBe('paused')
  })
  it('show the owner copycats, and the company what the owner asked for', async () => {
    const a = await joined('waiting'), b = await joined('waiting')
    const seen = (await owner('GET', '/owner/companies')).data.find((x: any) => x.company.id === b.company.id)
    expect(seen.warnings.some((w: string) => w.includes('same CAC number'))).toBe(true)
    expect(seen.warnings.some((w: string) => w.includes('KJA-123AB is also listed by'))).toBe(true)
    await owner('PUT', `/owner/companies/${a.company.id}`, { note: 'Send a clearer photo.' })
    expect((await a.call('GET', '/company')).data.company.note).toBe('Send a clearer photo.')
    expect((await owner('PUT', `/owner/companies/${a.company.id}`, { checks: ['cac'], seen: 'old details' })).status).toBe(409)
  })
  it('stay in the city they joined in, and list five cars until approved', async () => {
    const { call, company } = await joined('waiting')
    const { data } = await call('PUT', '/company', { ...details, name: 'New Name', city: 'Lagos' })
    expect(data.company).toMatchObject({ id: company.id, name: 'New Name', city: 'Abuja', status: 'waiting' })
    const more = await Promise.all(Array.from({ length: 6 }, () => call('POST', '/company/cars', prado())))
    expect(more.filter((r) => r.status === 201).length).toBe(4)
  })
})
