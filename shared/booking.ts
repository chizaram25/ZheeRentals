import { cityOf, companyOf, extras, findCar, findDuration, findOccasion, type DurationId, type ExtraId, type OccasionId } from './catalog.ts'
import { firstDate, hoursFrom, lastDate, pickupAt, pickupTimes } from './dates.ts'
import { quote } from './pricing.ts'

/** Hours a car needs after each hire to be cleaned and driven back. */
export const TURNAROUND_HOURS = 2
export const FREE_CANCEL_HOURS = 48

export interface Slot { date: string; time: string; duration: DurationId }

export interface BookingInput extends Slot {
  carId: string
  occasion: OccasionId
  extras: ExtraId[]
  name: string
  phone: string
  area: string
  address: string
  requests: string
  payment: 'card' | 'bank' | 'cash'
}

export interface Booking extends BookingInput { number: string; total: number; status: 'confirmed' | 'cancelled' }
export interface User { name: string; email: string }

export const validPhone = (p: string) => /^\+?\d{8,15}$/.test(p.replace(/[\s-]/g, ''))
export const validEmail = (e: string) => e.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)

/** The time a hire keeps its car off the road, turnaround included. */
export function blockedWindow({ date, time, duration }: Slot) {
  const from = pickupAt(date, time)
  return { from, to: hoursFrom(from, findDuration(duration).hours + TURNAROUND_HOURS) }
}

export function clashes(a: Slot, b: Slot) {
  const x = blockedWindow(a), y = blockedWindow(b)
  return x.from < y.to && y.from < x.to
}

export const canCancel = (b: Booking, now = new Date()) =>
  b.status === 'confirmed' && hoursFrom(now, FREE_CANCEL_HOURS) <= pickupAt(b.date, b.time)

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

export function readSlot(raw: Record<string, unknown>): Slot | string {
  const date = text(raw.date, 10), time = text(raw.time, 5), duration = text(raw.duration, 5) as DurationId
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < firstDate() || date > lastDate() || Number.isNaN(pickupAt(date, '12:00').getTime()))
    return 'Choose a date from tomorrow onwards, up to a year ahead.'
  if (!pickupTimes.includes(time)) return 'Choose a pickup time from the list.'
  if (!findDuration(duration)) return 'Choose how long you need the car.'
  return { date, time, duration }
}

/** Checks a booking request and works out its price. Returns a message when something is wrong. */
export function readBooking(raw: Record<string, unknown>): (BookingInput & { total: number }) | string {
  const slot = readSlot(raw)
  if (typeof slot === 'string') return slot
  const car = findCar(text(raw.carId, 40)), occasion = findOccasion(text(raw.occasion, 40))
  if (!car) return 'Choose a car.'
  if (!occasion || !car.occasions.includes(occasion.id)) return 'Choose an occasion this car is offered for.'
  const wanted = Array.isArray(raw.extras) ? raw.extras : []
  const chosen = extras.filter((x) => wanted.includes(x.id)).map((x) => x.id)
  const name = text(raw.name, 100), phone = text(raw.phone, 30), address = text(raw.address, 200), area = text(raw.area, 40)
  if (name.length < 2 || address.length < 3) return 'Add your name and the street address for pickup.'
  if (!validPhone(phone)) return 'Enter a phone number with 8 to 15 digits.'
  const { name: owner, city } = companyOf(car)
  if (!cityOf(area).areas.includes(area)) return 'Choose a pickup area from the list.'
  if (cityOf(area).name !== city) return `This car belongs to ${owner} and can only be booked in ${city}.`
  const payment = raw.payment
  if (payment !== 'card' && payment !== 'bank' && payment !== 'cash') return 'Choose how you would like to pay.'
  return {
    ...slot, carId: car.id, occasion: occasion.id, extras: chosen, name, phone, area, address,
    requests: text(raw.requests, 200), payment, total: quote(car, occasion, slot.duration, chosen).total,
  }
}

export const passwordOk = (p: string) => p.length >= 8 && p.length <= 200
export const PASSWORD_RULE = 'Use a password of at least 8 characters.'

export function readAccount(raw: Record<string, unknown>): { name: string; email: string; password: string } | string {
  const name = text(raw.name, 100), email = text(raw.email, 201).toLowerCase()
  const password = typeof raw.password === 'string' ? raw.password : ''
  if (name.length < 2) return 'Enter your name.'
  if (!validEmail(email)) return 'Enter a valid email address.'
  if (!passwordOk(password)) return PASSWORD_RULE
  return { name, email, password }
}
