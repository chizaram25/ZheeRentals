// The catalogue, shared by the site and the server. Pictures live in src/data.ts.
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

/** No two cities share an area name, so an area is enough to know the city. */
export const cities = [
  { name: 'Lagos', areas: ['Victoria Island', 'Ikoyi', 'Lekki Phase 1', 'Ikeja GRA', 'Surulere', 'Yaba', 'Maryland', 'Ajah'] },
  { name: 'Abuja', areas: ['Maitama', 'Asokoro', 'Wuse 2', 'Garki', 'Central Area', 'Jabi', 'Gwarinpa', 'Lugbe'] },
  { name: 'Port Harcourt', areas: ['Old GRA', 'New GRA', 'D-Line', 'Rumuola', 'Ada George', 'Eliozu', 'Woji', 'Peter Odili Road'] },
]
export const areas = cities.flatMap((c) => c.areas)
export const cityOf = (area: string) => cities.find((c) => c.areas.includes(area)) ?? cities[0]

/** `area` is where the company keeps its cars. */
export interface Company { id: string; name: string; city: string; area: string; about: string; /** Set once the site owner has checked it. */ checked?: boolean }

// Made-up samples. Real companies join through the site and live in the database (server/companies.ts).
export const companies: Company[] = [
  { id: 'tidewater', name: 'Tidewater Chauffeurs', city: 'Lagos', area: 'Surulere', about: 'Formal cars for weddings and family days.' },
  { id: 'palmview', name: 'Palmview Prestige Cars', city: 'Lagos', area: 'Victoria Island', about: 'Grand tourers and large SUVs, based on the Island.' },
  { id: 'motorcade', name: 'Mainland Motorcade', city: 'Lagos', area: 'Ikeja GRA', about: 'Executive cars for work, guests and airport runs, based in Ikeja.' },
  { id: 'zuma', name: 'Zuma Executive Cars', city: 'Abuja', area: 'Central Area', about: 'Cars for official visits, dinners and weddings.' },
  { id: 'savannah', name: 'Savannah Crest Cars', city: 'Abuja', area: 'Gwarinpa', about: 'Roomy cars for families and small convoys.' },
  { id: 'creekside', name: 'Creekside Chauffeurs', city: 'Port Harcourt', area: 'New GRA', about: 'Wedding cars, with ribbon and flowers on request.' },
  { id: 'rivergate', name: 'Rivergate Luxury Cars', city: 'Port Harcourt', area: 'Peter Odili Road', about: 'Cars that stand out in photos and at parties.' },
]

const all: OccasionId[] = ['wedding', 'graduation', 'vip', 'photoshoot']

export const cars: Car[] = [
  {
    id: 's-class', company: 'tidewater', name: 'Mercedes S-Class', body: 'Sedan', seats: 4, dayRate: 350000, occasions: all,
    blurb: 'A quiet, long-wheelbase sedan with a deep back seat. Our most requested car for weddings and graduations.',
    features: ['Leather interior', 'Panoramic roof', 'Climate control', 'Complimentary water'],
  },
  {
    id: 'ghost', company: 'tidewater', name: 'Rolls-Royce Ghost', body: 'Sedan', seats: 4, dayRate: 1200000, occasions: ['wedding', 'vip', 'photoshoot'],
    blurb: 'The full ceremony. A white Ghost makes the arrival the moment everyone remembers.',
    features: ['Rear-hinged doors', 'Lambswool carpets', 'Climate control', 'Complimentary water'],
  },
  {
    id: '7-series', company: 'motorcade', name: 'BMW 7 Series', body: 'Sedan', seats: 4, dayRate: 380000, occasions: all,
    blurb: 'Sharp lines and a modern cabin, for hosts who want something less expected than a Mercedes.',
    features: ['Leather interior', 'Ambient lighting', 'Climate control', 'Complimentary water'],
  },
  {
    id: 'continental', company: 'palmview', name: 'Bentley Continental GT', body: 'Coupe', seats: 2, dayRate: 900000, occasions: ['wedding', 'vip', 'photoshoot'],
    blurb: 'A two-door grand tourer for couples who want the drive to feel like part of the day.',
    features: ['Quilted leather', 'Wood veneer', 'Climate control', 'Complimentary water'],
  },
  {
    id: 'a8', company: 'motorcade', name: 'Audi A8 L', body: 'Sedan', seats: 4, dayRate: 300000, occasions: ['graduation', 'vip', 'photoshoot'],
    blurb: 'Understated and very comfortable. A good choice for guests of honour and formal dinners.',
    features: ['Leather interior', 'Extra rear legroom', 'Climate control', 'Complimentary water'],
  },
  {
    id: 'g-class', company: 'palmview', name: 'Mercedes G-Class', body: 'SUV', seats: 4, dayRate: 550000, occasions: ['graduation', 'vip', 'photoshoot'],
    blurb: 'Square, tall and impossible to miss. A favourite for graduations and photoshoots.',
    features: ['Leather interior', 'High seating', 'Climate control', 'Complimentary water'],
  },
  {
    id: 'range-rover', company: 'palmview', name: 'Range Rover', body: 'SUV', seats: 4, dayRate: 450000, occasions: all,
    blurb: 'Easy to step in and out of, even in a wedding dress, with room for the train.',
    features: ['Leather interior', 'Easy step-in height', 'Climate control', 'Complimentary water'],
  },
  {
    id: 'v-class', company: 'tidewater', name: 'Mercedes V-Class', body: 'Van', seats: 7, dayRate: 250000, occasions: all,
    blurb: 'Seven seats facing each other, so the bridal party or family can travel together.',
    features: ['Seven seats', 'Sliding doors', 'Climate control', 'Complimentary water'],
  },
  {
    id: 'prado', company: 'motorcade', name: 'Toyota Prado', body: 'SUV', seats: 7, dayRate: 280000, occasions: all,
    blurb: 'A dependable seven-seat SUV for the family, or for guests following behind.',
    features: ['Seven seats', 'High seating', 'Climate control', 'Complimentary water'],
  },
  {
    id: 'ghost-abuja', company: 'zuma', name: 'Rolls-Royce Ghost', body: 'Sedan', seats: 4, dayRate: 1250000, occasions: ['wedding', 'vip', 'photoshoot'],
    blurb: 'A black Ghost with a tall silver grille. Nobody will miss you arriving.',
    features: ['Rear-hinged doors', 'Lambswool carpets', 'Climate control', 'Complimentary water'],
  },
  {
    id: 'flying-spur', company: 'zuma', name: 'Bentley Flying Spur', body: 'Sedan', seats: 4, dayRate: 850000, occasions: ['wedding', 'vip', 'photoshoot'],
    blurb: 'A deep red four-door Bentley. As grand from the back seat as it is from the pavement.',
    features: ['Quilted leather', 'Wood veneer', 'Climate control', 'Complimentary water'],
  },
  {
    id: 's-class-abuja', company: 'zuma', name: 'Mercedes S-Class', body: 'Sedan', seats: 4, dayRate: 370000, occasions: all,
    blurb: 'Black, quiet and formal, with a deep back seat. The usual choice for guests of honour.',
    features: ['Leather interior', 'Reclining rear seats', 'Climate control', 'Complimentary water'],
  },
  {
    id: 'sport-black', company: 'zuma', name: 'Range Rover Sport', body: 'SUV', seats: 4, dayRate: 480000, occasions: all,
    blurb: 'All black, from the wheels to the grille, with an easy step up into the back.',
    features: ['Leather interior', 'High seating', 'Climate control', 'Complimentary water'],
  },
  {
    id: '7-series-abuja', company: 'savannah', name: 'BMW 7 Series', body: 'Sedan', seats: 4, dayRate: 360000, occasions: all,
    blurb: 'A calm, comfortable sedan with plenty of room in the back for long days out.',
    features: ['Leather interior', 'Extra rear legroom', 'Climate control', 'Complimentary water'],
  },
  {
    id: 'land-cruiser-abuja', company: 'savannah', name: 'Toyota Land Cruiser', body: 'SUV', seats: 7, dayRate: 320000, occasions: all,
    blurb: 'Seven seats in three rows, so one car can carry the whole family.',
    features: ['Seven seats', 'Roof rails', 'Climate control', 'Complimentary water'],
  },
  {
    id: 'wraith', company: 'creekside', name: 'Rolls-Royce Wraith', body: 'Coupe', seats: 4, dayRate: 1150000, occasions: ['wedding', 'vip', 'photoshoot'],
    blurb: 'A two-door Rolls-Royce in blue and silver, with room for two in the back.',
    features: ['Rear-hinged doors', 'Lambswool carpets', 'Climate control', 'Complimentary water'],
  },
  {
    id: 'maybach', company: 'creekside', name: 'Mercedes-Maybach S-Class', body: 'Sedan', seats: 4, dayRate: 950000, occasions: ['wedding', 'vip', 'photoshoot'],
    blurb: 'The longest and softest S-Class, shown here dressed for a wedding.',
    features: ['Reclining rear seats', 'Footrests', 'Climate control', 'Complimentary water'],
  },
  {
    id: 'land-cruiser-ph', company: 'creekside', name: 'Toyota Land Cruiser', body: 'SUV', seats: 7, dayRate: 330000, occasions: all,
    blurb: 'A black seven-seat Land Cruiser for the bridal party or the family.',
    features: ['Seven seats', 'Roof rails', 'Climate control', 'Complimentary water'],
  },
  {
    id: 'g-class-ph', company: 'rivergate', name: 'Mercedes G-Class', body: 'SUV', seats: 4, dayRate: 560000, occasions: ['graduation', 'vip', 'photoshoot'],
    blurb: 'A grey G-Class with a square, upright shape that suits photos at dusk.',
    features: ['Leather interior', 'High seating', 'Climate control', 'Complimentary water'],
  },
  {
    id: 'sport-white', company: 'rivergate', name: 'Range Rover Sport', body: 'SUV', seats: 4, dayRate: 500000, occasions: all,
    blurb: 'The newest shape of Range Rover Sport, in white. A clean match for a wedding dress.',
    features: ['Leather interior', 'Easy step-in height', 'Climate control', 'Complimentary water'],
  },
  {
    id: 'continental-orange', company: 'rivergate', name: 'Bentley Continental GT', body: 'Coupe', seats: 2, dayRate: 880000, occasions: ['wedding', 'vip', 'photoshoot'],
    blurb: 'A bright orange two-door Bentley, for couples who would rather not blend in.',
    features: ['Quilted leather', 'Wood veneer', 'Climate control', 'Complimentary water'],
  },
]

export const findCar = (id: string | null) => cars.find((c) => c.id === id)
export const companyOf = (car: Car) => companies.find((c) => c.id === car.company)!
/** A sample car with the company that owns it. */
export const findOffered = (id: string): Offered | undefined => {
  const car = findCar(id)
  return car && { car, company: companyOf(car) }
}
export const carsOf = <T extends Car>(list: T[], company: Company) => list.filter((c) => c.company === company.id)
export const findOccasion = (id: string | null) => occasions.find((o) => o.id === id)
export const findDuration = (id: DurationId) => durations.find((d) => d.id === id)!

export interface Offer { occasion: OccasionId; name: string; percent: number; until: string }

/** Applied automatically to bookings made up to and including `until`. */
export const offers: Offer[] = [
  { occasion: 'wedding', name: 'Wedding offer', percent: 20, until: '2027-03-31' },
  { occasion: 'graduation', name: 'Graduation offer', percent: 15, until: '2027-03-31' },
]

export const offerFor = (occasion: string, today: string) => offers.find((o) => o.occasion === occasion && today <= o.until)
