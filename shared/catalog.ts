// The catalogue, shared by the site and the server. The lists themselves are in the database.
export type OccasionId = 'wedding' | 'graduation' | 'vip' | 'photoshoot'
export const bodyTypes = ['Sedan', 'Coupe', 'SUV', 'Van'] as const
export type BodyType = (typeof bodyTypes)[number]
export type DurationId = '3h' | '6h' | '12h' | 'day'

export interface Car {
  id: string
  /** The one rental company that owns it. The car is only offered in that company's city. */
  company: string
  name: string
  body: BodyType
  seats: number
  dayRate: number
  blurb: string
  features: string[]
  occasions: OccasionId[]
}

export interface Offered { car: Car; company: Company }

export interface Occasion {
  id: OccasionId
  name: string
  line: string
  adjustment: number
}

export interface Duration { id: DurationId; name: string; hours: number; /** The part of the day rate it costs. */ share: number }
export type ExtraId = 'decorations' | 'champagne' | 'carpet' | 'photographer'
export interface Extra { id: ExtraId; name: string; line: string; price: number }
/** No two cities share an area name, so an area is enough to know the city. */
export interface City { name: string; areas: string[] }
/** `area` is where the company keeps its cars. */
export interface Company { id: string; name: string; city: string; area: string; about: string; /** Set once the site owner has checked it. */ checked?: boolean }
/** Applied automatically to bookings made up to and including `until`. */
export interface Offer { occasion: OccasionId; name: string; percent: number; until: string }

export interface Lists { cities: City[]; occasions: Occasion[]; durations: Duration[]; extras: Extra[]; offers: Offer[]; serviceFee: number }

// Filled by `setLists`: on the server from the database, on the site from what the server sends.
export let cities: City[] = []
export let areas: string[] = []
export let occasions: Occasion[] = []
export let durations: Duration[] = []
export let extras: Extra[] = []
export let offers: Offer[] = []
export let serviceFee = 0
export function setLists(lists: Lists) {
  ({ cities, occasions, durations, extras, offers, serviceFee } = lists)
  areas = cities.flatMap((c) => c.areas)
}

export const cityOf = (area: string) => cities.find((c) => c.areas.includes(area)) ?? cities[0]
export const carsOf = <T extends Car>(list: T[], company: Company) => list.filter((c) => c.company === company.id)
export const findOccasion = (id: string | null) => occasions.find((o) => o.id === id)
export const findDuration = (id: DurationId) => durations.find((d) => d.id === id)!
export const offerFor = (occasion: string, today: string) => offers.find((o) => o.occasion === occasion && today <= o.until)
