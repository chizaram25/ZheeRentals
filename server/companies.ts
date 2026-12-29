import { randomBytes } from 'node:crypto'
import type { Company, Offered } from '../shared/catalog.ts'
import { findOffered } from '../shared/catalog.ts'
import { isNewPhoto, photoAlt, photoBase64, type CarInput, type CompanyInput, type ListedCar, type OwnCar, type OwnCompany } from '../shared/company.ts'
import type { Db, Query } from './db.ts'

/** A readable id that cannot be the id of a sample: "zara-cars-3f9a1c". */
const newId = (name: string) => {
  const words = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)
  return `${words || 'x'}-${randomBytes(3).toString('hex')}`
}

const PHOTOS = `ARRAY(SELECT p.id FROM car_photos p WHERE p.car_id = c.id ORDER BY p.position) AS photos`
const photoPath = (id: string) => `/api/photos/${id}`

const toCompany = (r: any): Company => ({ id: r.id, name: r.name, city: r.city, area: r.area, about: r.about })
export const toOwnCompany = (r: any): OwnCompany => ({ ...toCompany(r), phone: r.phone, status: r.status })
const toCar = (r: any): ListedCar => ({
  id: r.id, company: r.company_id, name: r.name, body: r.body, seats: r.seats, dayRate: r.day_rate, blurb: r.blurb,
  features: r.features, occasions: r.occasions, photos: r.photos.map((id: string, i: number) => ({ src: photoPath(id), alt: photoAlt(r, i) })),
})
const toOwnCar = (r: any): OwnCar => ({ ...toCar(r), hidden: r.hidden })

/** The companies customers can book from, and the cars they are showing. */
export async function catalogue({ query }: Db) {
  const cars = (await query(`SELECT c.*, ${PHOTOS} FROM cars c JOIN companies o ON o.id = c.company_id
    WHERE o.status = 'live' AND NOT c.hidden ORDER BY c.created_at`)).rows.map(toCar)
  const companies = (await query(`SELECT * FROM companies WHERE status = 'live' ORDER BY created_at`)).rows.map(toCompany)
  return { companies: companies.filter((o) => cars.some((c) => c.company === o.id)), cars }
}

/** A car that can be booked right now, with its company. */
export async function offered({ query }: Db, id: string): Promise<Offered | undefined> {
  const sample = findOffered(id)
  if (sample) return sample
  const { rows: [car] } = await query(`SELECT c.*, ${PHOTOS} FROM cars c JOIN companies o ON o.id = c.company_id
    WHERE c.id = $1 AND o.status = 'live' AND NOT c.hidden`, [id])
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

/** Creates the company, or updates it. The city stays as it was, because bookings depend on it. */
export async function saveCompany({ query }: Db, userId: string, input: CompanyInput) {
  await query(`INSERT INTO companies (id, user_id, name, city, area, about, phone) VALUES ($1, $2, $3, $4, $5, $6, $7)
    ON CONFLICT (user_id) DO UPDATE SET name = $3, area = $5, about = $6, phone = $7`,
    [newId(input.name), userId, input.name, input.city, input.area, input.about, input.phone])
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

const values = (c: CarInput) => [c.name, c.body, c.seats, c.dayRate, c.blurb, c.features, c.occasions]

/** Adds a car unless the company already has `max`. Returns false when it is full. */
export const addCar = (db: Db, companyId: string, car: CarInput, max: number) => db.together(async (query) => {
  await query(`SELECT 1 FROM companies WHERE id = $1 FOR UPDATE`, [companyId]) // one at a time, so the count is right
  const { rows: [{ n }] } = await query(`SELECT count(*)::int AS n FROM cars WHERE company_id = $1`, [companyId])
  if (n >= max) return false
  const id = newId(car.name)
  await query(`INSERT INTO cars (id, company_id, name, body, seats, day_rate, blurb, features, occasions) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`, [id, companyId, ...values(car)])
  await savePhotos(query, id, car.photos)
  return true
})

/** Returns false when the company has no such car. */
export const updateCar = (db: Db, companyId: string, id: string, car: CarInput) => db.together(async (query) => {
  const { rows } = await query(`UPDATE cars SET name = $3, body = $4, seats = $5, day_rate = $6, blurb = $7, features = $8, occasions = $9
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
