import { blockedWindow, canCancel, clashes, passwordOk, PASSWORD_RULE, readAccount, readBooking, readDraft, type Booking, type Draft, type Slot } from '../../shared/booking.ts'
import { addDays, firstDate, fromKey, toKey } from '../../shared/dates.ts'
import * as samples from '../../samples/data.ts'
import { maxCars, photoAlt, readCar, readCompany, readProof, type ListedCar, type OwnCar, type OwnCompany } from '../../shared/company.ts'
import { ApiError, nobody, type Api, type Profile } from './types.ts'

// Stands in for the server in the preview build. It follows the same rules but
// keeps everything in this browser, so nothing here is shared or secure.

interface Member { name: string; email: string; salt: string; hash: string; favourites: string[]; bookings: Booking[]; draft?: Draft; company?: OwnCompany; cars?: OwnCar[] }
interface Saved { members: Member[]; current: string | null }

const KEY = 'zheerentals-preview'
let memory: Saved = { members: [], current: null }

function read(): Saved {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? memory } catch { return memory }
}
function write(saved: Saved) {
  memory = saved
  try { localStorage.setItem(KEY, JSON.stringify(saved)) } catch {
    // Full, most likely with car photos. Without anything saved we are in private browsing, so keep going in memory.
    if (localStorage.getItem(KEY)) throw new ApiError(507, 'This preview has run out of room in your browser. Use fewer photos.')
  }
}

async function digest(password: string, salt: string) {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 200_000 }, key, 256)
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('')
}

const profile = (m?: Member): Profile => (m ? { user: { name: m.name, email: m.email }, favourites: m.favourites, company: m.company?.name ?? null, owner: false, draft: m.draft ?? null } : nobody)
const member = (s: Saved) => s.members.find((m) => m.email === s.current)
function signedIn(s: Saved) {
  const m = member(s)
  if (!m) throw new ApiError(401, 'Sign in to continue.')
  return m
}

/** A made-up booking so the preview has a car that is taken: the Ghost, all of next Saturday. */
function sampleSlot(): Slot {
  const first = fromKey(firstDate())
  return { date: toKey(addDays(first, (6 - first.getDay() + 7) % 7)), time: '08:00', duration: 'day' }
}
const taken = (s: Saved) => [
  { carId: 'ghost', ...sampleSlot() },
  ...s.members.flatMap((m) => m.bookings).filter((b) => b.status === 'confirmed'),
]

const files = import.meta.glob<string>('../../samples/photos/*.jpg', { eager: true, import: 'default' })
const sampleCars: ListedCar[] = samples.cars.map((c) => ({ ...c, photos: c.photos.map((p) => ({ src: files[`../../samples/photos/${p.file}`], alt: p.alt })) }))
function sample(id: string) {
  const car = sampleCars.find((c) => c.id === id)
  return car && { car, company: samples.companies.find((o) => o.id === car.company)! }
}

/** Cars of companies made in this browser. They go live at once, because nobody else can see them. */
const showing = (s: Saved) => s.members.flatMap((m) => (m.cars ?? []).filter((c) => !c.hidden).map((car) => ({ car, company: m.company! })))
const offered = (s: Saved, id: string) => sample(id) ?? showing(s).find((o) => o.car.id === id)
const allBookings = (s: Saved) => s.members.flatMap((m) => m.bookings)
function garage(s: Saved) {
  const { company = null, cars = [] } = signedIn(s)
  return { company, cars, bookings: allBookings(s).filter((b) => cars.some((c) => c.id === b.carId)) }
}
const shortId = () => crypto.randomUUID().slice(0, 8)

export const browserApi: Api = {
  async me() { return profile(member(read())) },
  async signUp(raw) {
    const input = readAccount(raw)
    if (typeof input === 'string') throw new ApiError(400, input)
    const salt = crypto.randomUUID(), hash = await digest(input.password, salt), s = read()
    if (s.members.some((m) => m.email === input.email)) throw new ApiError(409, 'There is already an account with that email. Sign in instead.')
    const m: Member = { name: input.name, email: input.email, salt, hash, favourites: [], bookings: [] }
    write({ members: [...s.members, m], current: m.email })
    return profile(m)
  },
  async signIn({ email, password }) {
    const s = read(), m = s.members.find((x) => x.email === email.trim().toLowerCase())
    if (!m || (await digest(password, m.salt)) !== m.hash) throw new ApiError(401, 'That email and password do not match.')
    write({ ...s, current: m.email })
    return profile(m)
  },
  async signOut() { write({ ...read(), current: null }) },
  async rename(name) {
    const s = read(), m = signedIn(s)
    if (name.trim().length < 2) throw new ApiError(400, 'Enter your name.')
    m.name = name.trim().slice(0, 100)
    write(s)
    return profile(m)
  },
  async changePassword(current, next) {
    const s = read(), m = signedIn(s)
    if (!passwordOk(next)) throw new ApiError(400, PASSWORD_RULE)
    if ((await digest(current, m.salt)) !== m.hash) throw new ApiError(403, 'That password is not right.')
    m.salt = crypto.randomUUID()
    m.hash = await digest(next, m.salt)
    write(s)
  },
  async deleteAccount(password) {
    const s = read(), m = signedIn(s)
    if ((await digest(password, m.salt)) !== m.hash) throw new ApiError(403, 'That password is not right.')
    write({ members: s.members.filter((x) => x !== m), current: null })
  },
  async setFavourite(id, on) {
    const s = read(), m = signedIn(s)
    m.favourites = on ? [...new Set([...m.favourites, id])] : m.favourites.filter((f) => f !== id)
    write(s)
  },
  async saveDraft(draft) {
    const s = read()
    signedIn(s).draft = readDraft({ ...draft })
    write(s)
  },
  async busy(slot) { return [...new Set(taken(read()).filter((b) => clashes(b, slot)).map((b) => b.carId))] },
  async bookings() { return signedIn(read()).bookings },
  async book(raw) {
    const s = read(), m = signedIn(s), input = readBooking({ ...raw }, offered(s, raw.carId))
    if (typeof input === 'string') throw new ApiError(400, input)
    if (taken(s).some((b) => b.carId === input.carId && clashes(b, input)))
      throw new ApiError(409, 'Someone has just booked this car for that time. Choose another time or car.')
    const number = `ZR${input.date.slice(2, 4)}${String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0')}`
    const real = showing(s).find((o) => o.car.id === input.carId)
    const booking: Booking = { ...input, ...(real && { companyPhone: real.company.phone, plate: real.car.plate }), number, status: 'confirmed' }
    m.bookings.unshift(booking)
    write(s)
    return booking
  },
  async cancel(number) {
    const s = read(), b = signedIn(s).bookings.find((x) => x.number === number)
    if (!b) throw new ApiError(404, 'No such booking.')
    if (!canCancel(b)) throw new ApiError(409, 'Bookings can be cancelled online up to 48 hours before pickup.')
    b.status = 'cancelled'
    write(s)
    return b
  },
  async catalog() {
    const list = showing(read())
    return { ...samples.lists, companies: [...new Set(list.map((o) => o.company)), ...samples.companies], cars: [...list.map((o) => o.car), ...sampleCars] }
  },
  async garage() { return garage(read()) },
  async saveCompany(raw) {
    const s = read(), m = signedIn(s), input = readCompany({ ...raw, city: m.company?.city ?? raw.city })
    if (typeof input === 'string') throw new ApiError(400, input)
    m.company = { id: m.company?.id ?? `own-${shortId()}`, status: 'live', checked: true, note: '', proof: m.company?.proof ?? { cac: '', legalName: '', address: '', contact: '' }, ...input }
    write(s)
    return garage(s)
  },
  async saveCar(raw, id) {
    const s = read(), m = signedIn(s), input = readCar({ ...raw })
    if (typeof input === 'string') throw new ApiError(400, input)
    if (!m.company) throw new ApiError(404, 'Add your company first.')
    const cars = m.cars ??= [], old = cars.find((c) => c.id === id)
    if (!old && cars.length >= maxCars('live')) throw new ApiError(409, `You can list up to ${maxCars('live')} cars.`)
    const car: OwnCar = { ...input, id: old?.id ?? `own-${shortId()}`, company: m.company.id, hidden: old?.hidden ?? false, checked: true, photos: input.photos.map((src, i) => ({ src, alt: photoAlt(input, i) })) }
    m.cars = old ? cars.map((c) => (c === old ? car : c)) : [...cars, car]
    write(s)
  },
  async hideCar(id, hidden) {
    const s = read(), car = signedIn(s).cars?.find((c) => c.id === id)
    if (car) car.hidden = hidden
    write(s)
  },
  async deleteCar(id) {
    const s = read(), m = signedIn(s)
    if (allBookings(s).some((b) => b.carId === id && b.status === 'confirmed' && blockedWindow(b).to > new Date()))
      throw new ApiError(409, 'This car still has a booking to finish. Hide it to stop new bookings.')
    m.cars = m.cars?.filter((c) => c.id !== id)
    write(s)
  },
  async applicants() { return [] },
  async saveProof(raw) {
    const s = read(), m = signedIn(s), proof = readProof({ ...raw })
    if (typeof proof === 'string') throw new ApiError(400, proof)
    if (m.company) m.company.proof = proof
    write(s)
  },
  async review() {},
  async checkCar() {},
}
