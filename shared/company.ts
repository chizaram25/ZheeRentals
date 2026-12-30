import { text, validPhone, type Booking } from './booking.ts'
import { bodyTypes, cities, occasions, type Car, type Company, type Lists, type OccasionId } from './catalog.ts'

// What a rental company can put on the site. Checked by the forms and again by the server.

/** `waiting` until the site owner has looked at it. Only `live` companies are shown to customers. */
export type CompanyStatus = 'waiting' | 'live' | 'paused'
/** What a company sends so the site owner can check that it is real. Never shown to customers. */
export interface Proof { cac: string; legalName: string; address: string; contact: string }
/** `note` is what the site owner has asked the company to put right. */
export interface OwnCompany extends Company { phone: string; status: CompanyStatus; proof: Proof; note: string }
export interface Photo { src: string; alt: string }
export type ListedCar = Car & { photos: Photo[] }
/** What the site needs to show and price cars. */
export interface Catalog extends Lists { companies: Company[]; cars: ListedCar[] }
/** Customers only see a car once the site owner has checked its number plate. */
export type OwnCar = ListedCar & { hidden: boolean; plate: string; checked: boolean }
/** What a company sees about its own business. */
export interface Garage { company: OwnCompany | null; cars: OwnCar[]; bookings: Booking[] }
/** What the site owner sees about each company that has joined. */
export interface Applicant { company: OwnCompany; email: string; cars: OwnCar[]; checks: CheckId[]; /** Signs of a copycat, such as a number plate another company also uses. */ warnings: string[] }

/** The site owner must do all of these before a company can go live. */
export const checks = [
  { id: 'cac', name: 'The CAC register shows this number and name, and the business is active' },
  { id: 'phone', name: 'I called the company and spoke to the contact person' },
  { id: 'identity', name: 'The contact person showed me their ID and works there' },
  { id: 'place', name: 'I saw the office and the cars, in person or on a live video call' },
] as const
export type CheckId = (typeof checks)[number]['id']
export const allChecked = (done: string[]) => checks.every((c) => done.includes(c.id))

export type CompanyInput = Pick<OwnCompany, 'name' | 'city' | 'area' | 'about' | 'phone'>
/** Each photo is either one already saved (its address) or a new JPEG as a data URL. */
export type CarInput = Omit<Car, 'id' | 'company'> & { photos: string[]; plate: string }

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

export function readProof(raw: Record<string, unknown>): Proof | string {
  const cac = text(raw.cac, 20).toUpperCase().replace(/[\s-]/g, ''), legalName = text(raw.legalName, 100)
  const address = text(raw.address, 200), contact = text(raw.contact, 100)
  if (!/^(RC|BN)\d{3,8}$/.test(cac)) return 'Enter your CAC number with its letters, such as RC1234567 or BN1234567.'
  if (legalName.length < 2) return 'Enter the name on your CAC certificate.'
  if (address.length < 8) return 'Enter the full address of your office.'
  if (contact.length < 3) return 'Enter the full name of the person we should speak to.'
  return { cac, legalName, address, contact }
}

/** Writes a plate one way, so the same one always matches: "kja 123 ab" becomes "KJA-123AB". */
export const tidyPlate = (raw: unknown) => text(raw, 20).toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^([A-Z]{3})(\d{3}[A-Z]{2})$/, '$1-$2')

export function readCar(raw: Record<string, unknown>): CarInput | string {
  const name = text(raw.name, 60), blurb = text(raw.blurb, 200)
  const body = bodyTypes.find((b) => b === raw.body), seats = Number(raw.seats), dayRate = Number(raw.dayRate)
  const list = (v: unknown) => (Array.isArray(v) ? v : [])
  const features = list(raw.features).map((f) => text(f, 40)).filter(Boolean).slice(0, MAX_FEATURES)
  const chosen: OccasionId[] = occasions.filter((o) => list(raw.occasions).includes(o.id)).map((o) => o.id)
  const plate = tidyPlate(raw.plate)
  const photos = list(raw.photos).filter((p): p is string => typeof p === 'string')
  if (!photos.length) return 'Add at least one photo of the car.'
  if (photos.length > MAX_PHOTOS) return `Add up to ${MAX_PHOTOS} photos.`
  if (name.length < 2) return 'Enter the make and model of the car.'
  if (!/^(?=.*\d)(?=.*[A-Z])[A-Z0-9-]{4,10}$/.test(plate)) return 'Enter the number plate, such as KJA-123AB.'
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
  return { name, blurb, body, seats, dayRate, features, occasions: chosen, photos, plate }
}

export const photoBase64 = (photo: string) => photo.slice(JPEG.length)
export const photoAlt = (car: { name: string }, i: number) => (i ? `${car.name}, photo ${i + 1}` : car.name)

/** Upcoming hires first, soonest at the top, then the rest with the latest at the top. */
export function splitBookings<T extends Pick<Booking, 'date' | 'time' | 'status'>>(list: T[], today: string) {
  const at = (b: T) => b.date + b.time
  const coming = list.filter((b) => b.status === 'confirmed' && b.date >= today).sort((a, b) => at(a).localeCompare(at(b)))
  return { coming, rest: list.filter((b) => !coming.includes(b)).sort((a, b) => at(b).localeCompare(at(a))) }
}

/** What the owner was looking at when they made a check, so a late change cannot slip past them. */
export const seenAs = ({ name, phone, proof }: OwnCompany) => [name, phone, proof.cac, proof.legalName, proof.address, proof.contact].join('|')
