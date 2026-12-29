import { useEffect, useState } from 'react'
import { bodyTypes, cars, companyOf, occasions, type BodyType, type Car, type Company, type OccasionId } from '../data'
import { naira } from '../../shared/pricing.ts'
import { dateOk, useBusy, useStore } from '../store'
import { go } from '../router'
import { clock, shortDate } from '../../shared/dates.ts'
import { CityTabs, CompanyList } from '../Companies'
import { Button } from '../Button'
import { CarCard, Empty, Heart, Icon, Rates } from '../ui'

const sorts = {
  popular: { name: 'Most popular', by: (_a: Car, _b: Car) => 0 },
  low: { name: 'Price: low to high', by: (a: Car, b: Car) => a.dayRate - b.dayRate },
  high: { name: 'Price: high to low', by: (a: Car, b: Car) => b.dayRate - a.dayRate },
}

/** The rental companies in one city. `company` opens with its cars already showing. */
export function Cars({ occasion, company }: { occasion: OccasionId | null; company?: Company }) {
  const { draft, update, city, setCity } = useStore()
  const busy = useBusy()
  const [body, setBody] = useState<BodyType | ''>('')
  const [limit, setLimit] = useState<number>()
  const [sort, setSort] = useState<keyof typeof sorts>('popular')
  useEffect(() => { if (company) setCity(company.city) }, [company])
  if (company && company.city !== city.name) return null // for the moment it takes to change city

  const STEP = 50_000, rates = cars.map((c) => c.dayRate)
  const floor = Math.floor(Math.min(...rates) / STEP) * STEP || STEP, cap = Math.ceil(Math.max(...rates) / STEP) * STEP
  const max = Math.min(limit ?? cap, cap)
  const here = cars.filter((c) => companyOf(c).city === city.name)
  const fits = (c: Car) => (!occasion || c.occasions.includes(occasion)) && (!body || c.body === body) && c.dayRate <= max
  const found = here.filter(fits), owners = new Set(found.map((c) => c.company)).size
  const name = occasions.find((o) => o.id === occasion)?.name

  return (
    <div className="wrap">
      <h1>Rental companies in {city.name}</h1>
      <CityTabs onPick={() => { if (company) go('cars') }} />
      <nav className="chips" aria-label="Occasion">
        <a href="#cars" aria-current={!occasion || undefined}>Any occasion</a>
        {occasions.map((o) => <a key={o.id} href={`#cars-${o.id}`} aria-current={o.id === occasion || undefined}>{o.name}</a>)}
      </nav>
      <div className="listing">
        <aside className="filters">
          <label>Type
            <select id="filter-type" value={body} onChange={(e) => setBody(e.target.value as BodyType | '')}>
              <option value="">Any type</option>{bodyTypes.map((b) => <option key={b}>{b}</option>)}
            </select>
          </label>
          <label>Sort cars by
            <select id="filter-sort" value={sort} onChange={(e) => setSort(e.target.value as keyof typeof sorts)}>
              {Object.entries(sorts).map(([id, s]) => <option key={id} value={id}>{s.name}</option>)}
            </select>
          </label>
          <label className="range">Up to {naira(max)} a day
            <input id="filter-price" type="range" min={floor} max={cap} step={STEP} value={max} onChange={(e) => setLimit(Number(e.target.value))} />
          </label>
        </aside>
        <div>
          <p className="muted" aria-live="polite">{found.length
            ? `${found.length} ${found.length === 1 ? 'car' : 'cars'}${name ? ` for a ${name.toLowerCase().replace('vip', 'VIP')}` : ''} from ${owners} ${owners === 1 ? 'company' : 'companies'}. Choose a company to see its cars.`
            : 'No cars found'}</p>
          {dateOk(draft.date) && <p className="when"><Icon name="bookings" /><span>Showing what is free on {shortDate(draft.date)}, {clock(draft.time)}</span>
            <button onClick={() => update({ date: '' })}>Clear date</button></p>}
          <CompanyList key={city.name} fits={fits} busy={busy} open={company?.id} sort={sort === 'popular' ? undefined : sorts[sort].by} />
          {!found.length && <div className="panel"><p>No cars in {city.name} match. Try a higher price or another type.</p>
            <Button line onClick={() => { setBody(''); setLimit(undefined) }}>Clear filters</Button></div>}
        </div>
      </div>
    </div>
  )
}

export function CarDetails({ car }: { car: Car }) {
  const { chooseCar, setCity, draft } = useStore(), company = companyOf(car)
  const booked = useBusy().includes(car.id)
  const [shot, setShot] = useState(0)
  const photo = car.photos[shot]
  const apart = (c: Car) => Math.abs(c.dayRate - car.dayRate)
  const similar = cars.filter((c) => c.id !== car.id && companyOf(c).city === company.city).sort((x, y) => apart(x) - apart(y)).slice(0, 3)
  return (
    <div className="wrap">
      <a className="back" href={`#company-${company.id}`}><Icon name="back" />{company.name}</a>
      <div className="split">
        <div>
          <div className="stage">
            <img src={photo.src} alt={photo.alt} />
            <Heart car={car} />
          </div>
          {car.photos.length > 1 && (
            <div className="thumbs">
              {car.photos.map((p, i) => (
                <button key={p.src} aria-label={`Show photo ${i + 1}: ${p.alt}`} aria-pressed={i === shot} onClick={() => setShot(i)}>
                  <img src={p.src} alt="" />
                </button>
              ))}
            </div>
          )}
          <h1>{car.name}</h1>
          <p className="facts"><Icon name="seats" />{car.seats} seats <Icon name="driver" />Driver included</p>
          <p className="lead">{car.blurb}</p>
          {car.features.length > 0 && <><h2>What's included</h2>
          <ul className="ticks">{car.features.map((f) => <li key={f}><Icon name="check" />{f}</li>)}</ul></>}
          <h2>Good for</h2>
          <p>{occasions.filter((o) => car.occasions.includes(o.id)).map((o) => o.name).join(', ')}</p>
          <h2>Rental company</h2>
          <p><a href={`#company-${company.id}`}>{company.name}</a> in {company.city}. {company.about} This car can only be booked in {company.city}.</p>
          {company.checked && <p className="notice"><b>Checked by ZheeRentals.</b> We looked up this company's registration, spoke to the people who run it, and matched this car's number plate.</p>}
        </div>
        <aside className="summary buy">
          <p className="price"><b>{naira(car.dayRate)}</b> a day</p>
          <Rates car={car} />
          {booked && <p className="error">Already booked on {shortDate(draft.date)} at {clock(draft.time)}. You can choose another time.</p>}
          <Button onClick={() => { chooseCar(car.id); go('book-package') }}>Book this car<Icon name="next" /></Button>
          <p className="muted">Before package, extras and service fee. Free to cancel up to 48 hours before pickup.</p>
        </aside>
      </div>
      <div className="head"><h2>More cars in {company.city}</h2><a href="#cars" onClick={() => setCity(company.city)}>All companies in {company.city}</a></div>
      <div className="grid three">{similar.map((c) => <CarCard key={c.id} car={c} owner />)}</div>
    </div>
  )
}

export function Favourites() {
  const { favourites } = useStore()
  const saved = cars.filter((c) => favourites.includes(c.id))
  if (!saved.length) return <Empty icon="heart" title="No favourites yet"><p>Tap the heart on any car to keep it here.</p><Button href="#cars">Browse cars</Button></Empty>
  return <div className="wrap"><h1>Favourites</h1><div className="grid">{saved.map((c) => <CarCard key={c.id} car={c} owner />)}</div></div>
}
