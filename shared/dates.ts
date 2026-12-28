// Dates are kept as local 'YYYY-MM-DD' strings so time zones never shift the day.
const pad = (n: number) => String(n).padStart(2, '0')

export const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function addDays(from: Date, days: number) {
  return new Date(from.getFullYear(), from.getMonth(), from.getDate() + days)
}

export function fromKey(key: string) {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const longDate = (key: string) =>
  fromKey(key).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

export const shortDate = (key: string) =>
  fromKey(key).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

export function clock(time: string) {
  const [h, m] = time.split(':').map(Number)
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`
}

/** Pickup times from 7 AM to 10 PM, every half hour. */
export const pickupTimes = Array.from({ length: 31 }, (_, i) => `${pad(7 + Math.floor(i / 2))}:${i % 2 ? '30' : '00'}`)

const HOUR = 3_600_000
/** Lagos is one hour ahead of UTC all year. */
const LAGOS = '+01:00'

/** Today's date in Lagos, wherever the visitor or server is. */
export const lagosToday = (now = Date.now()) => new Date(now + HOUR).toISOString().slice(0, 10)
export const firstDate = () => toKey(addDays(fromKey(lagosToday()), 1))
export const lastDate = () => toKey(addDays(fromKey(lagosToday()), 365))

export const pickupAt = (date: string, time: string) => new Date(`${date}T${time}:00${LAGOS}`)
export const hoursFrom = (at: Date, hours: number) => new Date(at.getTime() + hours * HOUR)
