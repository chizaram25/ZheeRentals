import { readFile } from 'node:fs/promises'
import { cars, companies, lists } from '../samples/data.ts'
import type { Db } from './db.ts'

/** Fills a new database with the prices and the sample companies. Does nothing the next time, whatever has changed since. */
export const seed = (db: Db) => db.together(async (query) => {
  const { rows } = await query(`INSERT INTO seeded (name) VALUES ('start') ON CONFLICT DO NOTHING RETURNING name`)
  if (!rows.length) return
  for (const [i, c] of lists.cities.entries()) await query(`INSERT INTO cities VALUES ($1, $2, $3)`, [c.name, c.areas, i])
  for (const [i, o] of lists.occasions.entries()) await query(`INSERT INTO occasions VALUES ($1, $2, $3, $4, $5)`, [o.id, o.name, o.line, o.adjustment, i])
  for (const [i, d] of lists.durations.entries()) await query(`INSERT INTO durations VALUES ($1, $2, $3, $4, $5)`, [d.id, d.name, d.hours, d.share, i])
  for (const [i, x] of lists.extras.entries()) await query(`INSERT INTO extras VALUES ($1, $2, $3, $4, $5)`, [x.id, x.name, x.line, x.price, i])
  for (const o of lists.offers) await query(`INSERT INTO offers VALUES ($1, $2, $3, $4)`, [o.occasion, o.name, o.percent, o.until])
  await query(`INSERT INTO fees VALUES ('service', $1)`, [lists.serviceFee])
  // A moment apart, because the site lists them in the order they were added.
  const at = `now() + make_interval(secs => $1 * 0.001)`
  for (const [i, c] of companies.entries())
    await query(`INSERT INTO companies (created_at, id, name, city, area, about, phone, status, sample) VALUES (${at}, $2, $3, $4, $5, $6, '', 'live', true)`, [i, c.id, c.name, c.city, c.area, c.about])
  for (const [i, c] of cars.entries()) {
    await query(`INSERT INTO cars (created_at, id, company_id, name, body, seats, day_rate, blurb, features, occasions, checked) VALUES (${at}, $2, $3, $4, $5, $6, $7, $8, $9, $10, true)`,
      [i, c.id, c.company, c.name, c.body, c.seats, c.dayRate, c.blurb, c.features, c.occasions])
    for (const [position, p] of c.photos.entries())
      await query(`INSERT INTO car_photos (car_id, position, jpeg, alt) VALUES ($1, $2, decode($3, 'base64'), $4)`,
        [c.id, position, await readFile(new URL(`../samples/photos/${p.file}`, import.meta.url), 'base64'), p.alt])
  }
})
