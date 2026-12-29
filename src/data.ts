import scStudio from './img/sclass-studio.jpg'
import scHigh from './img/sclass-studio-high.jpg'
import scGrille from './img/sclass-grille.jpg'
import scWedding from './img/sclass-wedding.jpg'
import ghAlley from './img/ghost-alley.jpg'
import ghProfile from './img/ghost-profile.jpg'
import bmSide from './img/7-series-side.jpg'
import bmAirfield from './img/7-series-airfield.jpg'
import coFront from './img/continental-front.jpg'
import a8Front from './img/a8-front.jpg'
import gcStreet from './img/g-class-street.jpg'
import gcStudio from './img/g-class-studio.jpg'
import gcSide from './img/g-class-side.jpg'
import rrFront from './img/range-rover-front.jpg'
import rrRear from './img/range-rover-rear.jpg'
import vcFront from './img/v-class-front.jpg'
import occWedding from './img/occ-wedding.jpg'
import occGraduation from './img/occ-graduation.jpg'
import occVip from './img/occ-vip.jpg'
import occPhotoshoot from './img/occ-photoshoot.jpg'
import xDecor from './img/x-decor.jpg'
import xChampagne from './img/x-champagne.jpg'
import xCarpet from './img/x-carpet.jpg'
import xPhoto from './img/x-photo.jpg'
import csOrange from './img/continental-orange.jpg'
import fsFront from './img/flying-spur.jpg'
import lcBlack from './img/land-cruiser-black.jpg'
import lcRed from './img/land-cruiser-red.jpg'
import spBlack from './img/sport-black.jpg'
import spWhite from './img/sport-white.jpg'
import ghBlack from './img/ghost-black.jpg'
import prRear from './img/prado.jpg'
import wrFront from './img/wraith.jpg'
import * as catalog from '../shared/catalog.ts'
import type { Company, ExtraId, OccasionId } from '../shared/catalog.ts'
import type { ListedCar, Photo } from '../shared/company.ts'

export { areas, bodyTypes, carsOf, cities, cityOf, durations, findDuration } from '../shared/catalog.ts'
export type { BodyType, Company, DurationId, ExtraId, OccasionId } from '../shared/catalog.ts'

export type Car = ListedCar
export type Occasion = catalog.Occasion & { image: string }

const photos: Record<string, Photo[]> = {
  's-class': [
    { src: scStudio, alt: 'Black Mercedes S-Class in a white studio' },
    { src: scHigh, alt: 'The S-Class from above the front corner' },
  ],
  'ghost': [
    { src: ghAlley, alt: 'White Rolls-Royce Ghost between brick buildings' },
    { src: ghProfile, alt: 'The front half of the Ghost from the side' },
  ],
  '7-series': [
    { src: bmSide, alt: 'Black BMW 7 Series from the side, under a tree' },
  ],
  'continental': [
    { src: coFront, alt: 'Dark blue Bentley Continental GT from the front corner' },
  ],
  'a8': [
    { src: a8Front, alt: 'Black Audi A8 parked by a mountain road' },
  ],
  'g-class': [
    { src: gcStudio, alt: 'Black G-Class under studio lights' },
    { src: gcSide, alt: 'Black G-Class from the side' },
  ],
  'range-rover': [
    { src: rrFront, alt: 'Dark blue Range Rover on a palm-lined street' },
    { src: rrRear, alt: 'Rear view of the Range Rover' },
  ],
  'v-class': [
    { src: vcFront, alt: 'Black Mercedes people carrier with its side door open' },
  ],
  'prado': [{ src: prRear, alt: 'Silver Toyota Prado from behind, on open ground' }],
  'ghost-abuja': [{ src: ghBlack, alt: 'Black Rolls-Royce Ghost from the front' }],
  'wraith': [{ src: wrFront, alt: 'Blue and silver Rolls-Royce Wraith from the front' }],
  'flying-spur': [{ src: fsFront, alt: 'Deep red Bentley Flying Spur from the front' }],
  's-class-abuja': [{ src: scGrille, alt: 'Black Mercedes S-Class from the front, under trees' }],
  'sport-black': [{ src: spBlack, alt: 'Black Range Rover Sport in a white studio' }],
  '7-series-abuja': [{ src: bmAirfield, alt: 'Black BMW 7 Series on an airfield' }],
  'land-cruiser-abuja': [{ src: lcRed, alt: 'Dark red Toyota Land Cruiser on a paved yard' }],
  'maybach': [{ src: scWedding, alt: 'Mercedes-Maybach S-Class dressed with flowers and ribbon for a wedding' }],
  'land-cruiser-ph': [{ src: lcBlack, alt: 'Black Toyota Land Cruiser from the side' }],
  'g-class-ph': [{ src: gcStreet, alt: 'Grey Mercedes G-Class parked at dusk' }],
  'sport-white': [{ src: spWhite, alt: 'White Range Rover Sport beside a lake at sunrise' }],
  'continental-orange': [{ src: csOrange, alt: 'Orange Bentley Continental GT beside a concrete wall' }],
}

const occasionImages: Record<OccasionId, string> = {
  wedding: occWedding, graduation: occGraduation, vip: occVip, photoshoot: occPhotoshoot,
}
const extraImages: Record<ExtraId, string> = {
  decorations: xDecor, champagne: xChampagne, carpet: xCarpet, photographer: xPhoto,
}

const samples: Car[] = catalog.cars.map((c) => ({ ...c, photos: photos[c.id] }))

/** Every company and car customers can see. Starts as the samples; `showJoined` puts the real companies first. */
export let companies = catalog.companies
export let cars = samples
export function showJoined(joined: { companies: Company[]; cars: Car[] }) {
  companies = [...joined.companies, ...catalog.companies]
  cars = [...joined.cars, ...samples]
}
export const companyOf = (car: Car) => companies.find((c) => c.id === car.company)!
export const occasions: Occasion[] = catalog.occasions.map((o) => ({ ...o, image: occasionImages[o.id] }))
export const extras = catalog.extras.map((x) => ({ ...x, image: extraImages[x.id] }))

export const findCar = (id: string | null) => cars.find((c) => c.id === id)
export const findOccasion = (id: string | null) => occasions.find((o) => o.id === id)
