import { randomBytes } from 'node:crypto'
import { setLists, type Company, type Lists, type Offered } from '../shared/catalog.ts'
import { isNewPhoto, photoAlt, photoBase64, type Applicant, type CarInput, type Catalog, type CompanyInput, type ListedCar, type OwnCar, type OwnCompany, type Proof } from '../shared/company.ts'
import type { Db, Query } from './db.ts'

/** A readable id: "zara-cars-3f9a1c". */
const newId = (name: string) => {
  const words = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)
  return `${words || 'x'}-${randomBytes(3).toString('hex')}`
}

const PHOTOS = `(SELECT coalesce(json_agg(json_build_object('id', p.id, 'alt', p.alt) ORDER BY p.position), '[]') FROM car_photos p WHERE p.car_id = c.id) AS photos`
const photoPath = (id: string) => `/api/photos/${id}`

const toCompany = (r: any): Company => ({ id: r.id, name: r.name, city: r.city, area: r.area, about: r.about, checked: r.status === 'live' && !r.sample })
export const toOwnCompany = (r: any): OwnCompany => ({ ...toCompany(r), phone: r.phone, status: r.status, note: r.note,
  proof: { cac: r.cac, legalName: r.legal_name, address: r.address, contact: r.contact } })
const toCar = (r: any): ListedCar => ({
  id: r.id, company: r.company_id, name: r.name, body: r.body, seats: r.seats, dayRate: r.day_rate, blurb: r.blurb,
  features: r.features, occasions: r.occasions, photos: r.photos.map((p: { id: string; alt: string }, i: number) => ({ src: photoPath(p.id), alt: p.alt || photoAlt(r, i) })),
})
const toOwnCar = (r: any): OwnCar => ({ ...toCar(r), hidden: r.hidden, plate: r.plate, checked: r.checked })

/** Reads the cities, prices and offers, and puts them in place for the shared rules. */
export async function loadLists({ query }: Db) {
  const all = (table: string, order: string, fields = '*') => `(SELECT coalesce(json_agg(t ORDER BY t.${order}), '[]') FROM (SELECT ${fields} FROM ${table}) t)`
  const { rows: [lists] } = await query(`SELECT ${all('cities', 'position')} AS cities, ${all('occasions', 'position')} AS occasions, ${all('durations', 'position')} AS durations,
    ${all('extras', 'position')} AS extras, ${all('offers', 'occasion')} AS offers, coalesce((SELECT amount FROM fees WHERE name = 'service'), 0) AS "serviceFee"`)
  setLists(lists)
  return lists as Lists
}

/** Everything the site shows: the lists, the companies customers can book from, and the cars they are showing. Samples come last. */
export async function catalogue(db: Db): Promise<Catalog> {
  const { query } = db, lists = await loadLists(db)
  const cars = (await query(`SELECT c.*, ${PHOTOS} FROM cars c JOIN companies o ON o.id = c.company_id
    WHERE o.status = 'live' AND c.checked AND NOT c.hidden ORDER BY o.sample, c.created_at`)).rows.map(toCar)
  const companies = (await query(`SELECT * FROM companies WHERE status = 'live' ORDER BY sample, created_at`)).rows.map(toCompany)
  return { ...lists, companies: companies.filter((o) => cars.some((c) => c.company === o.id)), cars }
}

/** A car that can be booked right now, with its company. */
export async function offered({ query }: Db, id: string): Promise<Offered | undefined> {
  const { rows: [car] } = await query(`SELECT c.*, ${PHOTOS} FROM cars c JOIN companies o ON o.id = c.company_id
    WHERE c.id = $1 AND o.status = 'live' AND c.checked AND NOT c.hidden`, [id])
  if (!car) return undefined
  const { rows: [company] } = await query(`SELECT * FROM companies WHERE id = $1`, [car.company_id])
  return { car: toCar(car), company: toCompany(company) }
}

export async function companyOfUser({ query }: Db, userId: string): Promise<OwnCompany | null> {
  const { rows } = await query(`SELECT * FROM companies WHERE user_id = $1`, [userId])
  return rows[0] ? toOwnCompany(rows[0]) : null
}

export async function carsOfCompany({ query }: Db, companyId: string) {
  return (await query(`SELECT c.*, ${PHOTOS} FROM cars c WHERE c.company_id = $1 ORDER BY c.created_at`, [companyId])).rows.map(toOwnCar)
}

/** After a change to who a company is, the site owner has to check it again. */
const CHECK_AGAIN = `status = CASE companies.status WHEN 'paused' THEN 'paused' ELSE 'waiting' END, checks = '{}'`

/** Creates the company, or updates it. The city stays as it was, because bookings depend on it. */
export async function saveCompany({ query }: Db, userId: string, input: CompanyInput) {
  await query(`INSERT INTO companies (id, user_id, name, city, area, about, phone) VALUES ($1, $2, $3, $4, $5, $6, $7)
    ON CONFLICT (user_id) DO UPDATE SET name = $3, area = $5, about = $6, phone = $7`,
    [newId(input.name), userId, input.name, input.city, input.area, input.about, input.phone])
}

export async function checkAgain({ query }: Db, companyId: string) {
  await query(`UPDATE companies SET ${CHECK_AGAIN} WHERE id = $1`, [companyId])
}

export async function saveProof({ query }: Db, companyId: string, p: Proof) {
  await query(`UPDATE companies SET cac = $2, legal_name = $3, address = $4, contact = $5, note = '', ${CHECK_AGAIN} WHERE id = $1`,
    [companyId, p.cac, p.legalName, p.address, p.contact])
}

/** Every company that joined, for the site owner, with anything that looks like a copy of another one. */
export async function applicants(db: Db): Promise<Applicant[]> {
  const { rows } = await db.query(`SELECT o.*, u.email,
      ARRAY(SELECT x.name FROM companies x WHERE x.id <> o.id AND o.cac <> '' AND x.cac = o.cac) AS same_cac,
      ARRAY(SELECT x.name FROM companies x WHERE x.id <> o.id AND regexp_replace(x.phone, '\\D', '', 'g') = regexp_replace(o.phone, '\\D', '', 'g')) AS same_phone,
      ARRAY(SELECT DISTINCT c.plate || ' is also listed by ' || x.name FROM cars c JOIN cars d ON d.plate = c.plate AND d.company_id <> c.company_id
        JOIN companies x ON x.id = d.company_id WHERE c.company_id = o.id AND c.plate <> '') AS same_plate
    FROM companies o JOIN users u ON u.id = o.user_id ORDER BY o.created_at DESC`)
  return Promise.all(rows.map(async (r) => ({
    company: toOwnCompany(r), email: r.email, checks: r.checks, cars: await carsOfCompany(db, r.id),
    warnings: [
      ...r.same_cac.map((n: string) => `${n} gave the same CAC number`), ...r.same_phone.map((n: string) => `${n} gave the same phone number`), ...r.same_plate,
    ],
  })))
}

async function savePhotos(query: Query, carId: string, photos: string[]) {
  const kept = photos.filter((p) => !isNewPhoto(p)).map((p) => p.slice(photoPath('').length))
  await query(`DELETE FROM car_photos WHERE car_id = $1 AND NOT (id::text = ANY($2::text[]))`, [carId, kept])
  for (const [i, photo] of photos.entries()) {
    if (isNewPhoto(photo)) await query(`INSERT INTO car_photos (car_id, position, jpeg) VALUES ($1, $2, decode($3, 'base64'))`, [carId, i, photoBase64(photo)])
    else await query(`UPDATE car_photos SET position = $3 WHERE car_id = $1 AND id::text = $2`, [carId, photo.slice(photoPath('').length), i])
  }
  const { rows } = await query(`SELECT 1 FROM car_photos WHERE car_id = $1`, [carId])
  if (!rows.length) throw new Error('A car needs a photo')
}

const values = (c: CarInput) => [c.name, c.body, c.seats, c.dayRate, c.blurb, c.features, c.occasions, c.plate]

/** Adds a car unless the company already has `max`. Returns false when it is full. */
export const addCar = (db: Db, companyId: string, car: CarInput, max: number) => db.together(async (query) => {
  await query(`SELECT 1 FROM companies WHERE id = $1 FOR UPDATE`, [companyId]) // one at a time, so the count is right
  const { rows: [{ n }] } = await query(`SELECT count(*)::int AS n FROM cars WHERE company_id = $1`, [companyId])
  if (n >= max) return false
  const id = newId(car.name)
  await query(`INSERT INTO cars (id, company_id, name, body, seats, day_rate, blurb, features, occasions, plate) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`, [id, companyId, ...values(car)])
  await savePhotos(query, id, car.photos)
  return true
})

/** Returns false when the company has no such car. */
export const updateCar = (db: Db, companyId: string, id: string, car: CarInput) => db.together(async (query) => {
  const { rows } = await query(`UPDATE cars SET name = $3, body = $4, seats = $5, day_rate = $6, blurb = $7, features = $8, occasions = $9,
    checked = checked AND name = $3 AND plate = $10, plate = $10
    WHERE id = $1 AND company_id = $2 RETURNING id`, [id, companyId, ...values(car)])
  if (rows.length) await savePhotos(query, id, car.photos)
  return rows.length > 0
})

/** Whether any hire of the company's cars, or of one of them, has yet to finish. */
export async function hasHires({ query }: Db, companyId: string, carId?: string) {
  const { rows } = await query(`SELECT 1 FROM bookings b JOIN cars c ON c.id = b.car_id
    WHERE c.company_id = $1 AND ($2::text IS NULL OR c.id = $2) AND b.status = 'confirmed' AND upper(b.blocked) > now() LIMIT 1`, [companyId, carId ?? null])
  return rows.length > 0
}
