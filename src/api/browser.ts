import { canCancel, clashes, passwordOk, PASSWORD_RULE, readAccount, readBooking, type Booking, type Slot } from '../../shared/booking.ts'
import { cityOf } from '../../shared/catalog.ts'
import { addDays, firstDate, fromKey, toKey } from '../../shared/dates.ts'
import { ApiError, type Api, type Profile } from './types.ts'

// Stands in for the server in the preview build. It follows the same rules but
// keeps everything in this browser, so nothing here is shared or secure.

interface Member { name: string; email: string; salt: string; hash: string; favourites: string[]; bookings: Booking[] }
interface Saved { members: Member[]; current: string | null }

const KEY = 'zheerentals-preview'
let memory: Saved = { members: [], current: null }

function read(): Saved {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? memory } catch { return memory }
}
function write(saved: Saved) {
  memory = saved
  try { localStorage.setItem(KEY, JSON.stringify(saved)) } catch { /* private browsing: keep going in memory */ }
}

async function digest(password: string, salt: string) {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 200_000 }, key, 256)
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('')
}

const profile = (m?: Member): Profile => ({ user: m ? { name: m.name, email: m.email } : null, favourites: m?.favourites ?? [] })
const member = (s: Saved) => s.members.find((m) => m.email === s.current)
function signedIn(s: Saved) {
  const m = member(s)
  if (!m) throw new ApiError(401, 'Sign in to continue.')
  return m
}

/** A made-up booking so the preview has a car that is taken: the Ghost in Lagos, all of next Saturday. */
function sampleSlot(): Slot {
  const first = fromKey(firstDate())
  return { date: toKey(addDays(first, (6 - first.getDay() + 7) % 7)), time: '08:00', duration: 'day' }
}
const taken = (s: Saved, area: string) => [
  { carId: 'ghost', area: 'Ikoyi', ...sampleSlot() },
  ...s.members.flatMap((m) => m.bookings).filter((b) => b.status === 'confirmed'),
].filter((b) => cityOf(b.area) === cityOf(area))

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
  async busy(slot) { return [...new Set(taken(read(), slot.area).filter((b) => clashes(b, slot)).map((b) => b.carId))] },
  async bookings() { return signedIn(read()).bookings },
  async book(raw) {
    const s = read(), m = signedIn(s), input = readBooking({ ...raw })
    if (typeof input === 'string') throw new ApiError(400, input)
    if (taken(s, input.area).some((b) => b.carId === input.carId && clashes(b, input)))
      throw new ApiError(409, 'Someone has just booked this car for that time. Choose another time or car.')
    const number = `ZR${input.date.slice(2, 4)}${String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0')}`
    const booking: Booking = { ...input, number, status: 'confirmed' }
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
}
