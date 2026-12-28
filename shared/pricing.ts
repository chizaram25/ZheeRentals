import { extras, findDuration, offerFor, type Car, type DurationId, type ExtraId, type Occasion, type Offer } from './catalog.ts'
import { lagosToday } from './dates.ts'

export const SERVICE_FEE = 20000

export interface Quote {
  hire: number
  adjustment: number
  offer?: Offer
  /** Taken off the car and package, never off extras or the fee. */
  discount: number
  extras: { id: ExtraId; name: string; price: number }[]
  fee: number
  total: number
}

/** Total = (day rate × duration share + package adjustment) less any offer + extras + service fee. */
export function quote(car: Car, occasion: Occasion, duration: DurationId, extraIds: ExtraId[], today = lagosToday()): Quote {
  const hire = Math.round(car.dayRate * findDuration(duration).share)
  const chosen = extras.filter((e) => extraIds.includes(e.id)).map(({ id, name, price }) => ({ id, name, price }))
  const offer = offerFor(occasion.id, today)
  const discount = offer ? Math.round(((hire + occasion.adjustment) * offer.percent) / 100) : 0
  const total = hire + occasion.adjustment - discount + chosen.reduce((sum, e) => sum + e.price, 0) + SERVICE_FEE
  return { hire, adjustment: occasion.adjustment, offer, discount, extras: chosen, fee: SERVICE_FEE, total }
}

export const naira = (n: number) => `${n < 0 ? '−' : ''}₦${Math.abs(n).toLocaleString('en-US')}`
