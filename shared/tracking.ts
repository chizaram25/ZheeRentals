import type { Slot } from './booking.ts'
import { findDuration } from './catalog.ts'
import { hoursFrom, pickupAt } from './dates.ts'

/** The car sets off this many minutes before pickup. */
export const DRIVE_MINUTES = 45

export const stages = ['Booking confirmed', 'Driver assigned', 'Car on the way', 'Event in progress', 'Booking completed'] as const

/** When each stage begins. The first begins as soon as the booking is made. */
export function stageTimes(slot: Slot) {
  const pickup = pickupAt(slot.date, slot.time)
  return {
    assigned: hoursFrom(pickup, -24),
    leaving: hoursFrom(pickup, -DRIVE_MINUTES / 60),
    pickup,
    done: hoursFrom(pickup, findDuration(slot.duration).hours),
  }
}

/** Where a booking has got to. Simulated from the clock: there is no real car to follow. */
export function track(slot: Slot, now: Date) {
  const t = stageTimes(slot)
  const stage = [t.assigned, t.leaving, t.pickup, t.done].filter((at) => now >= at).length
  const left = Math.max(0, (t.pickup.getTime() - now.getTime()) / 60_000)
  const minutesAway = Math.ceil(left)
  const travelled = Math.min(1, Math.max(0, 1 - left / DRIVE_MINUTES))
  return { stage, minutesAway, travelled }
}
