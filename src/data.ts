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
import * as catalog from '../shared/catalog.ts'
import type { ExtraId, OccasionId } from '../shared/catalog.ts'

export { areas, cities, cityOf, durations, findDuration } from '../shared/catalog.ts'
export type { BodyType, DurationId, ExtraId, OccasionId } from '../shared/catalog.ts'

export interface Photo { src: string; alt: string }
export type Car = catalog.Car & { photos: Photo[] }
export type Occasion = catalog.Occasion & { image: string }

const photos: Record<string, Photo[]> = {
  's-class': [
    { src: scStudio, alt: 'Black Mercedes S-Class in a white studio' },
    { src: scHigh, alt: 'The S-Class from above the front corner' },
    { src: scGrille, alt: 'The S-Class from the front, under trees' },
    { src: scWedding, alt: 'An S-Class dressed with flowers and ribbon for a wedding' },
  ],
  'ghost': [
    { src: ghAlley, alt: 'White Rolls-Royce Ghost between brick buildings' },
    { src: ghProfile, alt: 'The front half of the Ghost from the side' },
  ],
  '7-series': [
    { src: bmSide, alt: 'Black BMW 7 Series from the side, under a tree' },
    { src: bmAirfield, alt: 'Black BMW 7 Series on an airfield' },
  ],
  'continental': [
    { src: coFront, alt: 'Dark blue Bentley Continental GT from the front corner' },
  ],
  'a8': [
    { src: a8Front, alt: 'Black Audi A8 parked by a mountain road' },
  ],
  'g-class': [
    { src: gcStreet, alt: 'Grey Mercedes G-Class parked at dusk' },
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
}

const occasionImages: Record<OccasionId, string> = {
  wedding: occWedding, graduation: occGraduation, vip: occVip, photoshoot: occPhotoshoot,
}
const extraImages: Record<ExtraId, string> = {
  decorations: xDecor, champagne: xChampagne, carpet: xCarpet, photographer: xPhoto,
}

export const cars: Car[] = catalog.cars.map((c) => ({ ...c, photos: photos[c.id] }))
export const occasions: Occasion[] = catalog.occasions.map((o) => ({ ...o, image: occasionImages[o.id] }))
export const extras = catalog.extras.map((x) => ({ ...x, image: extraImages[x.id] }))

export const findCar = (id: string | null) => cars.find((c) => c.id === id)
export const findOccasion = (id: string | null) => occasions.find((o) => o.id === id)
