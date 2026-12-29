import { text, validPhone, type Booking } from './booking.ts'
import { bodyTypes, cities, occasions, type Car, type Company, type OccasionId } from './catalog.ts'

// What a rental company can put on the site. Checked by the forms and again by the server.

/** `waiting` until the site owner has looked at it. Only `live` companies are shown to customers. */
export type CompanyStatus = 'waiting' | 'live' | 'paused'
export interface OwnCompany extends Company { phone: string; status: CompanyStatus }
export interface Photo { src: string; alt: string }
export type ListedCar = Car & { photos: Photo[] }
export type OwnCar = ListedCar & { hidden: boolean }
/** What a company sees about its own business. */
export interface Garage { company: OwnCompany | null; cars: OwnCar[]; bookings: Booking[] }
/** What the site owner sees about each company that has joined. */
export interface Applicant { company: OwnCompany; email: string; cars: OwnCar[] }

export type CompanyInput = Pick<OwnCompany, 'name' | 'city' | 'area' | 'about' | 'phone'>
/** Each photo is either one already saved (its address) or a new JPEG as a data URL. */
export type CarInput = Omit<Car, 'id' | 'company'> & { photos: string[] }

export const MIN_RATE = 20_000, MAX_RATE = 10_000_000
export const MAX_PHOTOS = 3, MAX_PHOTO_BYTES = 400_000
export const MAX_FEATURES = 8
/** Fewer until the company is approved, so a stranger cannot fill the database. */
export const maxCars = (status: CompanyStatus) => (status === 'live' ? 40 : 5)

const JPEG = 'data:image/jpeg;base64,'
export const isNewPhoto = (photo: string) => photo.startsWith('data:')

export function readCompany(raw: Record<string, unknown>): CompanyInput | string {
  const name = text(raw.name, 60), about = text(raw.about, 120), phone = text(raw.phone, 30)
  const city = cities.find((c) => c.name === raw.city), area = text(raw.area, 40)
  if (name.length < 2) return 'Enter the name of your company.'
  if (!city) return 'Choose the city you work in.'
  if (!city.areas.includes(area)) return `Choose the area of ${city.name} where you keep your cars.`
  if (!validPhone(phone)) return 'Enter a phone number with 8 to 15 digits.'
  if (about.length < 10) return 'Describe your company in a few words.'
  return { name, city: city.name, area, about, phone }
}

export function readCar(raw: Record<string, unknown>): CarInput | string {
  const name = text(raw.name, 60), blurb = text(raw.blurb, 200)
  const body = bodyTypes.find((b) => b === raw.body), seats = Number(raw.seats), dayRate = Number(raw.dayRate)
  const list = (v: unknown) => (Array.isArray(v) ? v : [])
  const features = list(raw.features).map((f) => text(f, 40)).filter(Boolean).slice(0, MAX_FEATURES)
  const chosen: OccasionId[] = occasions.filter((o) => list(raw.occasions).includes(o.id)).map((o) => o.id)
  const photos = list(raw.photos).filter((p): p is string => typeof p === 'string')
  if (!photos.length) return 'Add at least one photo of the car.'
  if (photos.length > MAX_PHOTOS) return `Add up to ${MAX_PHOTOS} photos.`
  if (name.length < 2) return 'Enter the make and model of the car.'
  if (!body) return 'Choose the type of car.'
  if (!Number.isInteger(seats) || seats < 1 || seats > 60) return 'Enter how many passengers the car seats.'
  if (!Number.isInteger(dayRate) || dayRate < MIN_RATE || dayRate > MAX_RATE)
    return `Enter a price for a full day between ₦${MIN_RATE.toLocaleString('en-US')} and ₦${MAX_RATE.toLocaleString('en-US')}.`
  if (blurb.length < 10) return 'Describe the car in a sentence.'
  if (!chosen.length) return 'Choose at least one occasion the car is for.'
  for (const p of photos.filter(isNewPhoto)) {
    // A JPEG always begins with the bytes FF D8 FF, which is "/9j/" in base64.
    if (!p.startsWith(`${JPEG}/9j/`) || !/^[A-Za-z0-9+/]+={0,2}$/.test(p.slice(JPEG.length))) return 'One of the photos is not a picture we can use.'
    if ((p.length - JPEG.length) * 3 / 4 > MAX_PHOTO_BYTES) return 'One of the photos is too large.'
  }
  return { name, blurb, body, seats, dayRate, features, occasions: chosen, photos }
}

export const photoBase64 = (photo: string) => photo.slice(JPEG.length)
export const photoAlt = (car: { name: string }, i: number) => (i ? `${car.name}, photo ${i + 1}` : car.name)

/** Upcoming hires first, soonest at the top, then the rest with the latest at the top. */
export function splitBookings<T extends Pick<Booking, 'date' | 'time' | 'status'>>(list: T[], today: string) {
  const at = (b: T) => b.date + b.time
  const coming = list.filter((b) => b.status === 'confirmed' && b.date >= today).sort((a, b) => at(a).localeCompare(at(b)))
  return { coming, rest: list.filter((b) => !coming.includes(b)).sort((a, b) => at(b).localeCompare(at(a))) }
}
