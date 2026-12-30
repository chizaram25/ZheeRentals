// What the site opens with. The server copies all of this into a new database once (server/seed.ts),
// and after that only the database counts. The preview build, which has no server, reads it from here.
// The companies are made up.
import type { Car, Company, Lists, OccasionId } from '../shared/catalog.ts'

/** The photos are in samples/photos. */
export type SampleCar = Car & { photos: { file: string; alt: string }[] }

const occasions: Lists['occasions'] = [
  { id: 'wedding', name: 'Wedding', line: 'Elegant cars for your wedding day', adjustment: 0 },
  { id: 'graduation', name: 'Graduation', line: 'Celebrate your success in style', adjustment: -50000 },
  { id: 'vip', name: 'VIP event', line: 'Premium cars for special events', adjustment: 50000 },
  { id: 'photoshoot', name: 'Photoshoot', line: 'Stylish cars for professional shoots', adjustment: 0 },
]

const durations: Lists['durations'] = [
  { id: '3h', name: '3 hours', hours: 3, share: 0.5 },
  { id: '6h', name: '6 hours', hours: 6, share: 0.7 },
  { id: '12h', name: '12 hours', hours: 12, share: 0.85 },
  { id: 'day', name: 'Full day', hours: 24, share: 1 },
]

const extras: Lists['extras'] = [
  { id: 'decorations', name: 'Wedding decorations', line: 'Fresh flowers arranged on the car', price: 80000 },
  { id: 'champagne', name: 'Champagne service', line: 'A chilled bottle and glasses on arrival', price: 150000 },
  { id: 'carpet', name: 'Red carpet', line: 'Rolled out for a grand arrival', price: 75000 },
  { id: 'photographer', name: 'Professional photographer', line: 'Someone to capture the whole event', price: 200000 },
]

const cities: Lists['cities'] = [
  { name: 'Lagos', areas: ['Victoria Island', 'Ikoyi', 'Lekki Phase 1', 'Ikeja GRA', 'Surulere', 'Yaba', 'Maryland', 'Ajah'] },
  { name: 'Abuja', areas: ['Maitama', 'Asokoro', 'Wuse 2', 'Garki', 'Central Area', 'Jabi', 'Gwarinpa', 'Lugbe'] },
  { name: 'Port Harcourt', areas: ['Old GRA', 'New GRA', 'D-Line', 'Rumuola', 'Ada George', 'Eliozu', 'Woji', 'Peter Odili Road'] },
]
const offers: Lists['offers'] = [
  { occasion: 'wedding', name: 'Wedding offer', percent: 20, until: '2027-03-31' },
  { occasion: 'graduation', name: 'Graduation offer', percent: 15, until: '2027-03-31' },
]

export const lists: Lists = { cities, occasions, durations, extras, offers, serviceFee: 20000 }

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

export const cars: SampleCar[] = [
  {
    id: 's-class', company: 'tidewater', name: 'Mercedes S-Class', body: 'Sedan', seats: 4, dayRate: 350000, occasions: all,
    blurb: 'A quiet, long-wheelbase sedan with a deep back seat. Our most requested car for weddings and graduations.',
    features: ['Leather interior', 'Panoramic roof', 'Climate control', 'Complimentary water'],
    photos: [{ file: 'sclass-studio.jpg', alt: 'Black Mercedes S-Class in a white studio' }, { file: 'sclass-studio-high.jpg', alt: 'The S-Class from above the front corner' }],
  },
  {
    id: 'ghost', company: 'tidewater', name: 'Rolls-Royce Ghost', body: 'Sedan', seats: 4, dayRate: 1200000, occasions: ['wedding', 'vip', 'photoshoot'],
    blurb: 'The full ceremony. A white Ghost makes the arrival the moment everyone remembers.',
    features: ['Rear-hinged doors', 'Lambswool carpets', 'Climate control', 'Complimentary water'],
    photos: [{ file: 'ghost-alley.jpg', alt: 'White Rolls-Royce Ghost between brick buildings' }, { file: 'ghost-profile.jpg', alt: 'The front half of the Ghost from the side' }],
  },
  {
    id: '7-series', company: 'motorcade', name: 'BMW 7 Series', body: 'Sedan', seats: 4, dayRate: 380000, occasions: all,
    blurb: 'Sharp lines and a modern cabin, for hosts who want something less expected than a Mercedes.',
    features: ['Leather interior', 'Ambient lighting', 'Climate control', 'Complimentary water'],
    photos: [{ file: '7-series-side.jpg', alt: 'Black BMW 7 Series from the side, under a tree' }],
  },
  {
    id: 'continental', company: 'palmview', name: 'Bentley Continental GT', body: 'Coupe', seats: 2, dayRate: 900000, occasions: ['wedding', 'vip', 'photoshoot'],
    blurb: 'A two-door grand tourer for couples who want the drive to feel like part of the day.',
    features: ['Quilted leather', 'Wood veneer', 'Climate control', 'Complimentary water'],
    photos: [{ file: 'continental-front.jpg', alt: 'Dark blue Bentley Continental GT from the front corner' }],
  },
  {
    id: 'a8', company: 'motorcade', name: 'Audi A8 L', body: 'Sedan', seats: 4, dayRate: 300000, occasions: ['graduation', 'vip', 'photoshoot'],
    blurb: 'Understated and very comfortable. A good choice for guests of honour and formal dinners.',
    features: ['Leather interior', 'Extra rear legroom', 'Climate control', 'Complimentary water'],
    photos: [{ file: 'a8-front.jpg', alt: 'Black Audi A8 parked by a mountain road' }],
  },
  {
    id: 'g-class', company: 'palmview', name: 'Mercedes G-Class', body: 'SUV', seats: 4, dayRate: 550000, occasions: ['graduation', 'vip', 'photoshoot'],
    blurb: 'Square, tall and impossible to miss. A favourite for graduations and photoshoots.',
    features: ['Leather interior', 'High seating', 'Climate control', 'Complimentary water'],
    photos: [{ file: 'g-class-studio.jpg', alt: 'Black G-Class under studio lights' }, { file: 'g-class-side.jpg', alt: 'Black G-Class from the side' }],
  },
  {
    id: 'range-rover', company: 'palmview', name: 'Range Rover', body: 'SUV', seats: 4, dayRate: 450000, occasions: all,
    blurb: 'Easy to step in and out of, even in a wedding dress, with room for the train.',
    features: ['Leather interior', 'Easy step-in height', 'Climate control', 'Complimentary water'],
    photos: [{ file: 'range-rover-front.jpg', alt: 'Dark blue Range Rover on a palm-lined street' }, { file: 'range-rover-rear.jpg', alt: 'Rear view of the Range Rover' }],
  },
  {
    id: 'v-class', company: 'tidewater', name: 'Mercedes V-Class', body: 'Van', seats: 7, dayRate: 250000, occasions: all,
    blurb: 'Seven seats facing each other, so the bridal party or family can travel together.',
    features: ['Seven seats', 'Sliding doors', 'Climate control', 'Complimentary water'],
    photos: [{ file: 'v-class-front.jpg', alt: 'Black Mercedes people carrier with its side door open' }],
  },
  {
    id: 'prado', company: 'motorcade', name: 'Toyota Prado', body: 'SUV', seats: 7, dayRate: 280000, occasions: all,
    blurb: 'A dependable seven-seat SUV for the family, or for guests following behind.',
    features: ['Seven seats', 'High seating', 'Climate control', 'Complimentary water'],
    photos: [{ file: 'prado.jpg', alt: 'Silver Toyota Prado from behind, on open ground' }],
  },
  {
    id: 'ghost-abuja', company: 'zuma', name: 'Rolls-Royce Ghost', body: 'Sedan', seats: 4, dayRate: 1250000, occasions: ['wedding', 'vip', 'photoshoot'],
    blurb: 'A black Ghost with a tall silver grille. Nobody will miss you arriving.',
    features: ['Rear-hinged doors', 'Lambswool carpets', 'Climate control', 'Complimentary water'],
    photos: [{ file: 'ghost-black.jpg', alt: 'Black Rolls-Royce Ghost from the front' }],
  },
  {
    id: 'flying-spur', company: 'zuma', name: 'Bentley Flying Spur', body: 'Sedan', seats: 4, dayRate: 850000, occasions: ['wedding', 'vip', 'photoshoot'],
    blurb: 'A deep red four-door Bentley. As grand from the back seat as it is from the pavement.',
    features: ['Quilted leather', 'Wood veneer', 'Climate control', 'Complimentary water'],
    photos: [{ file: 'flying-spur.jpg', alt: 'Deep red Bentley Flying Spur from the front' }],
  },
  {
    id: 's-class-abuja', company: 'zuma', name: 'Mercedes S-Class', body: 'Sedan', seats: 4, dayRate: 370000, occasions: all,
    blurb: 'Black, quiet and formal, with a deep back seat. The usual choice for guests of honour.',
    features: ['Leather interior', 'Reclining rear seats', 'Climate control', 'Complimentary water'],
    photos: [{ file: 'sclass-grille.jpg', alt: 'Black Mercedes S-Class from the front, under trees' }],
  },
  {
    id: 'sport-black', company: 'zuma', name: 'Range Rover Sport', body: 'SUV', seats: 4, dayRate: 480000, occasions: all,
    blurb: 'All black, from the wheels to the grille, with an easy step up into the back.',
    features: ['Leather interior', 'High seating', 'Climate control', 'Complimentary water'],
    photos: [{ file: 'sport-black.jpg', alt: 'Black Range Rover Sport in a white studio' }],
  },
  {
    id: '7-series-abuja', company: 'savannah', name: 'BMW 7 Series', body: 'Sedan', seats: 4, dayRate: 360000, occasions: all,
    blurb: 'A calm, comfortable sedan with plenty of room in the back for long days out.',
    features: ['Leather interior', 'Extra rear legroom', 'Climate control', 'Complimentary water'],
    photos: [{ file: '7-series-airfield.jpg', alt: 'Black BMW 7 Series on an airfield' }],
  },
  {
    id: 'land-cruiser-abuja', company: 'savannah', name: 'Toyota Land Cruiser', body: 'SUV', seats: 7, dayRate: 320000, occasions: all,
    blurb: 'Seven seats in three rows, so one car can carry the whole family.',
    features: ['Seven seats', 'Roof rails', 'Climate control', 'Complimentary water'],
    photos: [{ file: 'land-cruiser-red.jpg', alt: 'Dark red Toyota Land Cruiser on a paved yard' }],
  },
  {
    id: 'wraith', company: 'creekside', name: 'Rolls-Royce Wraith', body: 'Coupe', seats: 4, dayRate: 1150000, occasions: ['wedding', 'vip', 'photoshoot'],
    blurb: 'A two-door Rolls-Royce in blue and silver, with room for two in the back.',
    features: ['Rear-hinged doors', 'Lambswool carpets', 'Climate control', 'Complimentary water'],
    photos: [{ file: 'wraith.jpg', alt: 'Blue and silver Rolls-Royce Wraith from the front' }],
  },
  {
    id: 'maybach', company: 'creekside', name: 'Mercedes-Maybach S-Class', body: 'Sedan', seats: 4, dayRate: 950000, occasions: ['wedding', 'vip', 'photoshoot'],
    blurb: 'The longest and softest S-Class, shown here dressed for a wedding.',
    features: ['Reclining rear seats', 'Footrests', 'Climate control', 'Complimentary water'],
    photos: [{ file: 'sclass-wedding.jpg', alt: 'Mercedes-Maybach S-Class dressed with flowers and ribbon for a wedding' }],
  },
  {
    id: 'land-cruiser-ph', company: 'creekside', name: 'Toyota Land Cruiser', body: 'SUV', seats: 7, dayRate: 330000, occasions: all,
    blurb: 'A black seven-seat Land Cruiser for the bridal party or the family.',
    features: ['Seven seats', 'Roof rails', 'Climate control', 'Complimentary water'],
    photos: [{ file: 'land-cruiser-black.jpg', alt: 'Black Toyota Land Cruiser from the side' }],
  },
  {
    id: 'g-class-ph', company: 'rivergate', name: 'Mercedes G-Class', body: 'SUV', seats: 4, dayRate: 560000, occasions: ['graduation', 'vip', 'photoshoot'],
    blurb: 'A grey G-Class with a square, upright shape that suits photos at dusk.',
    features: ['Leather interior', 'High seating', 'Climate control', 'Complimentary water'],
    photos: [{ file: 'g-class-street.jpg', alt: 'Grey Mercedes G-Class parked at dusk' }],
  },
  {
    id: 'sport-white', company: 'rivergate', name: 'Range Rover Sport', body: 'SUV', seats: 4, dayRate: 500000, occasions: all,
    blurb: 'The newest shape of Range Rover Sport, in white. A clean match for a wedding dress.',
    features: ['Leather interior', 'Easy step-in height', 'Climate control', 'Complimentary water'],
    photos: [{ file: 'sport-white.jpg', alt: 'White Range Rover Sport beside a lake at sunrise' }],
  },
  {
    id: 'continental-orange', company: 'rivergate', name: 'Bentley Continental GT', body: 'Coupe', seats: 2, dayRate: 880000, occasions: ['wedding', 'vip', 'photoshoot'],
    blurb: 'A bright orange two-door Bentley, for couples who would rather not blend in.',
    features: ['Quilted leather', 'Wood veneer', 'Climate control', 'Complimentary water'],
    photos: [{ file: 'continental-orange.jpg', alt: 'Orange Bentley Continental GT beside a concrete wall' }],
  },
]
