// The catalogue, shared by the site and the server. Pictures live in src/data.ts.
export type OccasionId = 'wedding' | 'graduation' | 'vip' | 'photoshoot'
export type BodyType = 'Sedan' | 'Coupe' | 'SUV' | 'Van'
export type DurationId = '3h' | '6h' | '12h' | 'day'

export interface Car {
  id: string
  name: string
  body: BodyType
  seats: number
  dayRate: number
  blurb: string
  features: string[]
  occasions: OccasionId[]
}

export interface Occasion {
  id: OccasionId
  name: string
  line: string
  adjustment: number
}

export const occasions: Occasion[] = [
  { id: 'wedding', name: 'Wedding', line: 'Elegant cars for your wedding day', adjustment: 0 },
  { id: 'graduation', name: 'Graduation', line: 'Celebrate your success in style', adjustment: -50000 },
  { id: 'vip', name: 'VIP event', line: 'Premium cars for special events', adjustment: 50000 },
  { id: 'photoshoot', name: 'Photoshoot', line: 'Stylish cars for professional shoots', adjustment: 0 },
]

export const durations: { id: DurationId; name: string; hours: number; share: number }[] = [
  { id: '3h', name: '3 hours', hours: 3, share: 0.5 },
  { id: '6h', name: '6 hours', hours: 6, share: 0.7 },
  { id: '12h', name: '12 hours', hours: 12, share: 0.85 },
  { id: 'day', name: 'Full day', hours: 24, share: 1 },
]

export const extras = [
  { id: 'decorations', name: 'Wedding decorations', line: 'Fresh flowers arranged on the car', price: 80000 },
  { id: 'champagne', name: 'Champagne service', line: 'A chilled bottle and glasses on arrival', price: 150000 },
  { id: 'carpet', name: 'Red carpet', line: 'Rolled out for a grand arrival', price: 75000 },
  { id: 'photographer', name: 'Professional photographer', line: 'Someone to capture the whole event', price: 200000 },
] as const

export type ExtraId = (typeof extras)[number]['id']

/** Each city keeps its own set of cars. No two cities share an area name, so an area is enough to know the city. */
export const cities = [
  { name: 'Lagos', areas: ['Victoria Island', 'Ikoyi', 'Lekki Phase 1', 'Ikeja GRA', 'Surulere', 'Yaba', 'Maryland', 'Ajah'] },
  { name: 'Abuja', areas: ['Maitama', 'Asokoro', 'Wuse 2', 'Garki', 'Central Area', 'Jabi', 'Gwarinpa', 'Lugbe'] },
  { name: 'Port Harcourt', areas: ['Old GRA', 'New GRA', 'D-Line', 'Rumuola', 'Ada George', 'Eliozu', 'Woji', 'Peter Odili Road'] },
]
export const areas = cities.flatMap((c) => c.areas)
export const cityOf = (area: string) => cities.find((c) => c.areas.includes(area)) ?? cities[0]

const all: OccasionId[] = ['wedding', 'graduation', 'vip', 'photoshoot']

export const cars: Car[] = [
  {
    id: 's-class', name: 'Mercedes S-Class', body: 'Sedan', seats: 4, dayRate: 350000, occasions: all,
    blurb: 'A quiet, long-wheelbase sedan with a deep back seat. Our most requested car for weddings and graduations.',
    features: ['Leather interior', 'Panoramic roof', 'Climate control', 'Complimentary water'],
  },
  {
    id: 'ghost', name: 'Rolls-Royce Ghost', body: 'Sedan', seats: 4, dayRate: 1200000, occasions: ['wedding', 'vip', 'photoshoot'],
    blurb: 'The full ceremony. A white Ghost makes the arrival the moment everyone remembers.',
    features: ['Rear-hinged doors', 'Lambswool carpets', 'Climate control', 'Complimentary water'],
  },
  {
    id: '7-series', name: 'BMW 7 Series', body: 'Sedan', seats: 4, dayRate: 380000, occasions: all,
    blurb: 'Sharp lines and a modern cabin, for hosts who want something less expected than a Mercedes.',
    features: ['Leather interior', 'Ambient lighting', 'Climate control', 'Complimentary water'],
  },
  {
    id: 'continental', name: 'Bentley Continental GT', body: 'Coupe', seats: 2, dayRate: 900000, occasions: ['wedding', 'vip', 'photoshoot'],
    blurb: 'A two-door grand tourer for couples who want the drive to feel like part of the day.',
    features: ['Quilted leather', 'Wood veneer', 'Climate control', 'Complimentary water'],
  },
  {
    id: 'a8', name: 'Audi A8 L', body: 'Sedan', seats: 4, dayRate: 300000, occasions: ['graduation', 'vip', 'photoshoot'],
    blurb: 'Understated and very comfortable. A good choice for guests of honour and formal dinners.',
    features: ['Leather interior', 'Extra rear legroom', 'Climate control', 'Complimentary water'],
  },
  {
    id: 'g-class', name: 'Mercedes G-Class', body: 'SUV', seats: 4, dayRate: 550000, occasions: ['graduation', 'vip', 'photoshoot'],
    blurb: 'Square, tall and impossible to miss. A favourite for graduations and photoshoots.',
    features: ['Leather interior', 'High seating', 'Climate control', 'Complimentary water'],
  },
  {
    id: 'range-rover', name: 'Range Rover', body: 'SUV', seats: 4, dayRate: 450000, occasions: all,
    blurb: 'Easy to step in and out of, even in a wedding dress, with room for the train.',
    features: ['Leather interior', 'Easy step-in height', 'Climate control', 'Complimentary water'],
  },
  {
    id: 'v-class', name: 'Mercedes V-Class', body: 'Van', seats: 7, dayRate: 250000, occasions: all,
    blurb: 'Seven seats facing each other, so the bridal party or family can travel together.',
    features: ['Seven seats', 'Sliding doors', 'Climate control', 'Complimentary water'],
  },
]

export const findCar = (id: string | null) => cars.find((c) => c.id === id)
export const findOccasion = (id: string | null) => occasions.find((o) => o.id === id)
export const findDuration = (id: DurationId) => durations.find((d) => d.id === id)!

export interface Offer { occasion: OccasionId; name: string; percent: number; until: string }

/** Applied automatically to bookings made up to and including `until`. */
export const offers: Offer[] = [
  { occasion: 'wedding', name: 'Wedding offer', percent: 20, until: '2027-03-31' },
  { occasion: 'graduation', name: 'Graduation offer', percent: 15, until: '2027-03-31' },
]

export const offerFor = (occasion: string, today: string) => offers.find((o) => o.occasion === occasion && today <= o.until)
