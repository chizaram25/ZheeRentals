import occWedding from './img/occ-wedding.jpg'
import occGraduation from './img/occ-graduation.jpg'
import occVip from './img/occ-vip.jpg'
import occPhotoshoot from './img/occ-photoshoot.jpg'
import xDecor from './img/x-decor.jpg'
import xChampagne from './img/x-champagne.jpg'
import xCarpet from './img/x-carpet.jpg'
import xPhoto from './img/x-photo.jpg'
import * as catalog from '../shared/catalog.ts'
import type { Company, ExtraId, OccasionId } from '../shared/catalog.ts'
import type { Catalog, ListedCar } from '../shared/company.ts'

export { areas, bodyTypes, carsOf, cities, cityOf, durations, findDuration } from '../shared/catalog.ts'
export type { BodyType, Company, DurationId, ExtraId, OccasionId } from '../shared/catalog.ts'

export type Car = ListedCar
export type Occasion = catalog.Occasion & { image: string }

const occasionImages: Record<OccasionId, string> = {
  wedding: occWedding, graduation: occGraduation, vip: occVip, photoshoot: occPhotoshoot,
}
const extraImages: Record<ExtraId, string> = {
  decorations: xDecor, champagne: xChampagne, carpet: xCarpet, photographer: xPhoto,
}

/** Everything customers can see. Empty until `showCatalog` puts in what the server sent. */
export let companies: Company[] = []
export let cars: Car[] = []
export let occasions: Occasion[] = []
export let extras: (catalog.Extra & { image: string })[] = []
export function showCatalog(all: Catalog) {
  catalog.setLists(all);
  ({ companies, cars } = all)
  occasions = all.occasions.map((o) => ({ ...o, image: occasionImages[o.id] ?? occVip }))
  extras = all.extras.map((x) => ({ ...x, image: extraImages[x.id] ?? xDecor }))
}
export const companyOf = (car: Car) => companies.find((c) => c.id === car.company)!

export const findCar = (id: string | null) => cars.find((c) => c.id === id)
export const findOccasion = (id: string | null) => occasions.find((o) => o.id === id)
