import type { ReactNode } from 'react'
import { companyOf, type Car } from './data'
import { durations, findDuration } from '../shared/catalog.ts'
import { naira } from '../shared/pricing.ts'
import { Button } from './Button'
import { useStore } from './store'

const paths = {
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z',
  bookings: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  heart: 'M12 20C5 15 3 12 3 8.8A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 9 1.800C21 12 19 15 12 20z',
  profile: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-5 4-7 8-7s8 2 8 7',
  back: 'M20 12H5M11 6l-6 6 6 6',
  next: 'M4 12h15M13 6l6 6-6 6',
  play: 'M8 5.500v13l10.500-6.500z',
  pause: 'M9 6v12M15 6v12',
  check: 'M5 12.500l4.500 4.500L19 7.500',
  seats: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 19c0-4 3-6 6-6s6 2 6 6M16 11a3 3 0 0 0 0-6M17 13c2.500.5 4 2.500 4 6',
  driver: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM3.500 10.500 10 12M20.500 10.500 14 12M12 14v7',
  car: 'M4 16v-3l2-5c.4-1 1-1.500 2-1.500h8c1 0 1.600.5 2 1.500l2 5v3M4 13h16M3.500 16h17v2.500h-3V16M6.500 16v2.500h-3V16',
  tag: 'M4 4h8l8 8-8 8-8-8zM8.500 8.500h.01',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.4-1 .8-1 1.700M12 16.800v.01',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM9 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  plus: 'M12 5v14M5 12h14',
  install: 'M12 4v11M7 11l5 5 5-5M5 20h14',
  close: 'M6 6l12 12M18 6 6 18',
  phone: 'M6 3h4l1.500 5-2.500 1.500a12 12 0 0 0 5.500 5.500L16 12.500l5 1.500v4c0 1.500-1 3-3 3C10 21 3 14 3 6c0-2 1.500-3 3-3z',
  mail: 'M3.500 5.500h17v13h-17zM4 6.500l8 6.500 8-6.500',
  lock: 'M5 11h14v9.500H5zM8 11V8a4 4 0 0 1 8 0v3',
  seen: 'M2 12c4-8 16-8 20 0-4 8-16 8-20 0zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  unseen: 'M2 12c4 5 16 5 20 0M6 15l-1.500 2.500M12 16v3M18 15l1.500 2.500',
  office: 'M5 21V4h9v17M14 10h5v11M3 21h18M8 8h3M8 12h3M8 16h3',
  papers: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  words: 'M4 6h16M4 11h16M4 16h10',
  pin: 'M12 21s7-6.500 7-11.500a7 7 0 0 0-14 0C5 14.500 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
}
export type IconName = keyof typeof paths

export const Icon = ({ name, filled }: { name: IconName; filled?: boolean }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" fill={filled ? 'currentColor' : 'none'}
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>
)

// The Z is a car: roof, raked windscreen, long bonnet, two wheels. The rest of the name is drawn, not typed.
export const Logo = () => (
  <span className="logo">
    <svg viewBox="0 0 528 68" aria-hidden="true">
          <path fill="var(--red)" d="M19 2H85L45 36H80C89 36 94 41.500 94 49V54H87.500A12.500 12.500 0 0 0 62.500 54H35.500A12.500 12.500 0 0 0 10.500 54H2V46L46 16H12Z" />
          <path fill="currentColor" fillRule="evenodd" d="M23 44.500a9.500 9.500 0 1 0 0 19 9.500 9.500 0 0 0 0-19zm0 6a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7zM75 44.500a9.500 9.500 0 1 0 0 19 9.500 9.500 0 0 0 0-19zm0 6a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7z" />
          <path fill="currentColor" d="M102.6 63.5V4.7L113.3 2.4V23.8Q118.3 19.2 125.8 19.2Q130.8 19.2 134.7 21.3Q138.5 23.5 140.7 27.4Q142.9 31.3 142.9 36.4V63.5H132.2V38Q132.2 33.6 129.7 31Q127.1 28.4 122.7 28.4Q119.7 28.4 117.3 29.6Q115 30.8 113.3 33.1V63.5ZM171.3 64.3Q164.8 64.3 159.5 61.3Q154.3 58.3 151.2 53.2Q148.1 48.1 148.1 41.8Q148.1 35.5 151.1 30.4Q154 25.3 159.1 22.3Q164.1 19.3 170.3 19.3Q176.5 19.3 181.3 22.3Q186.2 25.4 189 30.6Q191.8 35.9 191.8 42.5V45.3H159Q159.7 48.2 161.5 50.5Q163.3 52.7 166 54Q168.7 55.3 171.8 55.3Q174.8 55.3 177.4 54.4Q180 53.4 181.8 51.7L188.7 58.2Q184.8 61.3 180.6 62.8Q176.5 64.3 171.3 64.3ZM158.9 37.6H181.2Q180.6 34.8 179 32.7Q177.4 30.6 175.1 29.4Q172.8 28.1 170.1 28.1Q167.3 28.1 165 29.3Q162.7 30.5 161.1 32.6Q159.5 34.7 158.9 37.6ZM218.4 64.3Q211.9 64.3 206.7 61.3Q201.4 58.3 198.3 53.2Q195.2 48.1 195.2 41.8Q195.2 35.5 198.2 30.4Q201.1 25.3 206.2 22.3Q211.3 19.3 217.5 19.3Q223.6 19.3 228.5 22.3Q233.3 25.4 236.1 30.6Q238.9 35.9 238.9 42.5V45.3H206.1Q206.9 48.2 208.6 50.5Q210.4 52.7 213.1 54Q215.8 55.3 218.9 55.3Q221.9 55.3 224.5 54.4Q227.1 53.4 228.9 51.7L235.9 58.2Q231.9 61.3 227.8 62.8Q223.6 64.3 218.4 64.3ZM206 37.6H228.3Q227.7 34.8 226.1 32.7Q224.5 30.6 222.2 29.4Q220 28.1 217.2 28.1Q214.4 28.1 212.1 29.3Q209.8 30.5 208.2 32.6Q206.6 34.7 206 37.6ZM245.2 63.5V4.7H273.4Q279.3 4.7 283.8 7Q288.4 9.3 290.9 13.3Q293.5 17.4 293.5 22.7Q293.5 28.3 290.3 32.6Q287.1 36.9 281.9 39L294.9 63.5H282.3L270.6 40.6H256.5V63.5ZM256.5 31.3H272.4Q276.8 31.3 279.4 29Q282.1 26.7 282.1 22.9Q282.1 19.1 279.4 16.8Q276.8 14.5 272.4 14.5H256.5ZM320.3 64.3Q313.8 64.3 308.5 61.3Q303.3 58.3 300.2 53.2Q297.1 48.1 297.1 41.8Q297.1 35.5 300.1 30.4Q303 25.3 308.1 22.3Q313.1 19.3 319.3 19.3Q325.5 19.3 330.4 22.3Q335.2 25.4 338 30.6Q340.8 35.9 340.8 42.5V45.3H308Q308.7 48.2 310.5 50.5Q312.3 52.7 315 54Q317.7 55.3 320.8 55.3Q323.8 55.3 326.4 54.4Q329 53.4 330.8 51.7L337.8 58.2Q333.8 61.3 329.6 62.8Q325.5 64.3 320.3 64.3ZM307.9 37.6H330.2Q329.6 34.8 328 32.7Q326.4 30.6 324.1 29.4Q321.8 28.1 319.1 28.1Q316.3 28.1 314 29.3Q311.7 30.5 310.1 32.6Q308.5 34.7 307.9 37.6ZM346.2 63.5V20H356.9V23.8Q361.9 19.2 369.4 19.2Q374.4 19.2 378.3 21.3Q382.1 23.5 384.3 27.4Q386.5 31.3 386.5 36.4V63.5H375.8V38Q375.8 33.6 373.3 31Q370.7 28.4 366.3 28.4Q363.3 28.4 360.9 29.6Q358.6 30.8 356.9 33.1V63.5ZM413.8 64.2Q406.8 64.2 403.2 61Q399.6 57.8 399.6 51.6V28.9H390.5V20H399.6V8.9L410.2 6.5V20H422.8V28.9H410.2V49.4Q410.2 52.5 411.6 53.8Q413 55.1 416.3 55.1Q418 55.1 419.4 54.9Q420.8 54.7 422.5 54.1V62.9Q420.7 63.5 418.2 63.9Q415.7 64.2 413.8 64.2ZM440.5 64.3Q435.9 64.3 432.3 62.6Q428.7 60.9 426.7 57.9Q424.6 54.8 424.6 50.9Q424.6 44.7 429.4 41.2Q434.1 37.8 442.4 37.8Q448.2 37.8 453.3 39.6V36.1Q453.3 32.1 450.9 30.1Q448.5 28.1 443.8 28.1Q441 28.1 437.8 29Q434.6 29.8 430.4 31.7L426.6 23.8Q431.7 21.4 436.3 20.3Q440.9 19.2 445.5 19.2Q454.2 19.2 459 23.3Q463.9 27.5 463.9 35.1V63.5H453.3V60.2Q450.6 62.3 447.4 63.3Q444.3 64.3 440.5 64.3ZM434.8 50.7Q434.8 53.4 437.1 54.9Q439.4 56.5 443.3 56.5Q446.2 56.5 448.7 55.8Q451.3 55 453.3 53.3V46.8Q451.1 45.8 448.8 45.3Q446.4 44.8 443.6 44.8Q439.5 44.8 437.2 46.4Q434.8 48 434.8 50.7ZM471 63.5V4.7L481.7 2.9V63.5ZM505 64.3Q499.2 64.3 494.1 62.8Q489.1 61.2 485.3 58.2L490.7 51.1Q494.5 53.7 497.9 55Q501.4 56.2 504.9 56.2Q508.9 56.2 511.4 54.8Q513.8 53.4 513.8 51.1Q513.8 49.3 512.4 48.2Q511 47.1 508 46.6L499.8 45.4Q493.3 44.4 490 41.3Q486.6 38.1 486.6 32.8Q486.6 28.7 488.8 25.6Q491 22.6 495 20.9Q499 19.3 504.5 19.3Q509.2 19.3 513.7 20.6Q518.2 21.9 522.2 24.7L517 31.6Q513.4 29.4 510.1 28.4Q506.9 27.3 503.5 27.3Q500.2 27.3 498.2 28.6Q496.2 29.9 496.2 32Q496.2 34 497.6 35Q499 36.1 502.4 36.6L510.6 37.8Q517.1 38.7 520.5 41.9Q523.9 45.1 523.9 50.2Q523.9 54.2 521.4 57.4Q518.9 60.6 514.7 62.5Q510.5 64.3 505 64.3Z" />
    </svg>
  </span>
)

export const CarPicture = ({ car }: { car: Pick<Car, 'photos'> }) => (
  <div className="picture">{car.photos[0] ? <img loading="lazy" src={car.photos[0].src} alt={car.photos[0].alt} /> : <Icon name="car" />}</div>
)

export function Heart({ car }: { car: Car }) {
  const { favourites, toggleFavourite } = useStore()
  const on = favourites.includes(car.id)
  return (
    <button className="heart" aria-pressed={on} aria-label={`Save ${car.name} to favourites`} onClick={() => toggleFavourite(car.id)}>
      <Icon name="heart" filled={on} />
    </button>
  )
}

/** What the car alone costs for each length of hire. */
export const Rates = ({ car }: { car: Pick<Car, 'dayRate'> }) => (
  <dl className="rates">
    {durations.map((d) => <div key={d.id}><dt>{d.name}</dt><dd>{naira(Math.round(car.dayRate * d.share))}</dd></div>)}
  </dl>
)

/** `owner` names the rental company, for places where cars from different ones sit together. */
export const CarCard = ({ car, booked, owner }: { car: Car; booked?: boolean; owner?: boolean }) => (
  <article className={booked ? 'card car booked' : 'card car'}>
    <a href={`#car-${car.id}`} tabIndex={-1} aria-hidden="true"><CarPicture car={car} /></a>
    {booked && <span className="badge">Booked at this time</span>}
    <Heart car={car} />
    <div className="body">
      <h3><a href={`#car-${car.id}`}>{car.name}</a></h3>
      <p className="facts"><Icon name="seats" />{car.seats} seats <Icon name="driver" />With driver</p>
      {owner ? <p className="owner"><a href={`#company-${car.company}`}>{companyOf(car).name}</a>, {companyOf(car).city}</p> : <p className="blurb">{car.blurb}</p>}
      <div className="foot">
        <p className="price"><b>{naira(car.dayRate)}</b> a day<small>{naira(Math.round(car.dayRate * findDuration('3h').share))} for 3 hours</small></p>
        <Button line href={`#car-${car.id}`}>View car</Button>
      </div>
    </div>
  </article>
)

export const Empty = ({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) => (
  <section className="empty"><Icon name={icon} /><h1>{title}</h1>{children}</section>
)
