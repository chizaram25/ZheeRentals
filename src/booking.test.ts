import { describe, expect, it } from 'vitest'
import { areas, cars, carsOf, cities, companies, findCar, findOccasion } from '../shared/catalog.ts'
import { quote } from '../shared/pricing.ts'
import { addDays, clock, firstDate, lagosToday, pickupTimes, toKey } from '../shared/dates.ts'
import { canCancel, clashes, type Booking } from '../shared/booking.ts'
import routes from './map/routes.json'
import { track } from '../shared/tracking.ts'
import { missingStep, emptyDraft } from './store'

const sClass = findCar('s-class')!
const wedding = findOccasion('wedding')!

describe('quote', () => {
  const [during, after] = ['2027-03-31', '2027-04-01']
  it('charges the full day rate plus the fee', () => expect(quote(sClass, wedding, 'day', [], after).total).toBe(370000))
  it('charges 70% for six hours', () => expect(quote(sClass, wedding, '6h', [], after).hire).toBe(245000))
  it('applies the package adjustment and extras', () => {
    const q = quote(sClass, findOccasion('graduation')!, '3h', ['champagne', 'carpet'], after)
    expect(q.total).toBe(175000 - 50000 + 150000 + 75000 + 20000)
  })
  it('takes the offer off the car and package only, until its last day', () => {
    const q = quote(sClass, findOccasion('graduation')!, '3h', ['champagne'], during)
    expect([q.discount, q.total]).toEqual([18750, 125000 - 18750 + 150000 + 20000])
  })
  it('has no offer on VIP events', () => expect(quote(sClass, findOccasion('vip')!, 'day', [], during).discount).toBe(0))
})

describe('dates', () => {
  it('rolls over the year', () => expect(toKey(addDays(new Date(2026, 11, 31), 1))).toBe('2027-01-01'))
  it('formats noon and evening', () => expect([clock('12:00'), clock('18:30')]).toEqual(['12:00 PM', '6:30 PM']))
  it('offers 7 AM to 10 PM', () => expect([pickupTimes[0], pickupTimes.at(-1)]).toEqual(['07:00', '22:00']))
})

describe('missingStep', () => {
  const d = { ...emptyDraft, carId: 's-class', occasion: 'wedding' as const, date: firstDate(), time: '18:00' }
  it('sends people without a car to the cars page', () => expect(missingStep(emptyDraft, 'book-extras')).toBe('cars'))
  it('asks again when the car does not suit the package', () =>
    expect(missingStep({ ...d, carId: 'ghost', occasion: 'graduation' }, 'book-date')).toBe('book-package'))
  it('needs a date before extras', () => expect(missingStep({ ...d, date: '' }, 'book-extras')).toBe('book-date'))
  it('needs contact details before checkout', () => expect(missingStep(d, 'book-checkout')).toBe('book-details'))
  it('lets a complete draft through', () =>
    expect(missingStep({ ...d, name: 'A B', phone: '08031234567', address: '1 Road' }, 'book-checkout')).toBeNull())
  it('rejects a date that has passed', () => expect(missingStep({ ...d, date: '2020-01-01' }, 'book-extras')).toBe('book-date'))
})

describe('availability', () => {
  const at = (date: string, time: string, duration: '3h' | 'day' = '3h') => ({ date, time, duration })
  it('uses the Lagos date', () => expect(lagosToday(Date.parse('2026-12-31T23:30:00Z'))).toBe('2027-01-01'))
  it('runs past midnight', () => expect(clashes(at('2027-01-05', '22:00'), at('2027-01-06', '07:00'))).toBe(false))
  it('blocks the next morning after a full day', () => expect(clashes(at('2027-01-05', '08:00', 'day'), at('2027-01-06', '09:30'))).toBe(true))
  it('allows free cancelling until exactly 48 hours before', () => {
    const b = { ...at('2027-01-05', '10:00'), status: 'confirmed' } as Booking
    expect(canCancel(b, new Date('2027-01-03T09:00:00Z'))).toBe(true)
    expect(canCancel(b, new Date('2027-01-03T09:00:01Z'))).toBe(false)
  })
})

describe('track', () => {
  const slot = { date: '2027-01-05', time: '10:00', duration: '3h' as const } // 09:00 UTC
  const at = (iso: string) => track(slot, new Date(iso))
  it('moves through every stage', () =>
    expect(['2027-01-01T00:00:00Z', '2027-01-04T09:00:00Z', '2027-01-05T08:15:00Z', '2027-01-05T09:00:00Z', '2027-01-05T12:00:00Z'].map((t) => at(t).stage)).toEqual([0, 1, 2, 3, 4]))
  it('counts down to pickup', () => expect(at('2027-01-05T08:45:00Z').minutesAway).toBe(15))
})

describe('cities', () => {
  it('never share an area name', () => expect(new Set(areas).size).toBe(areas.length))
  it('have rental companies, each with cars and a road on the map to every area', () => {
    for (const city of cities) expect(companies.some((c) => c.city === city.name), city.name).toBe(true)
    for (const c of companies) {
      expect(carsOf(cars, c).length, c.name).toBeGreaterThan(0)
      const roads = (routes as Record<string, Record<string, number[][]>>)[c.id]
      expect(Object.keys(roads).sort()).toEqual([...cities.find((x) => x.name === c.city)!.areas].sort())
      expect(new Set(Object.values(roads).map((r) => String(r[0]))).size, c.name).toBe(1)
    }
  })
  it('own each car once', () => {
    expect(new Set(cars.map((c) => c.id)).size).toBe(cars.length)
    expect(cars.every((c) => companies.some((x) => x.id === c.company))).toBe(true)
  })
})
