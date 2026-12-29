import { useState } from 'react'
import { cars, cities, occasions, type BodyType, type Car, type OccasionId } from '../data'
import { naira } from '../../shared/pricing.ts'
import { dateOk, useBusy, useStore } from '../store'
import { go } from '../router'
import { clock, shortDate } from '../../shared/dates.ts'
import { CityField } from '../CityField'
import { Button } from '../Button'
import { CarCard, Empty, Heart, Icon, Rates } from '../ui'

const priceFloor = Math.min(...cars.map((c) => c.dayRate))
const priceCap = Math.max(...cars.map((c) => c.dayRate))

const sorts = {
  popular: { name: 'Most popular', by: (_a: Car, _b: Car) => 0 },
  low: { name: 'Price: low to high', by: (a: Car, b: Car) => a.dayRate - b.dayRate },
  high: { name: 'Price: high to low', by: (a: Car, b: Car) => b.dayRate - a.dayRate },
}

export function Cars({ occasion }: { occasion: OccasionId | null }) {
  const { draft, update, city } = useStore()
  const busy = useBusy()
  const [body, setBody] = useState<BodyType | ''>('')
  const [max, setMax] = useState(priceCap)
  const [sort, setSort] = useState<keyof typeof sorts>('popular')
  const found = cars
    .filter((c) => (!occasion || c.occasions.includes(occasion)) && (!body || c.body === body) && c.dayRate <= max)
    .sort((a, b) => Number(busy.includes(a.id)) - Number(busy.includes(b.id)) || sorts[sort].by(a, b))
  const name = occasions.find((o) => o.id === occasion)?.name

  return (
    <div className="wrap">
      <h1>{name ? `${name} cars` : 'Cars'} in {city.name}</h1>
      <nav className="chips" aria-label="Occasion">
        <a href="#cars" aria-current={!occasion || undefined}>All</a>
        {occasions.map((o) => <a key={o.id} href={`#cars-${o.id}`} aria-current={o.id === occasion || undefined}>{o.name}</a>)}
      </nav>
      <div className="listing">
        <aside className="filters">
          <CityField id="filter-city" />
          <label>Type
            <select id="filter-type" value={body} onChange={(e) => setBody(e.target.value as BodyType | '')}>
              <option value="">Any type</option><option>Sedan</option><option>Coupe</option><option>SUV</option><option>Van</option>
            </select>
          </label>
          <label>Sort by
            <select id="filter-sort" value={sort} onChange={(e) => setSort(e.target.value as keyof typeof sorts)}>
              {Object.entries(sorts).map(([id, s]) => <option key={id} value={id}>{s.name}</option>)}
            </select>
          </label>
          <label className="range">Up to {naira(max)} a day
            <input id="filter-price" type="range" min={priceFloor} max={priceCap} step={50000} value={max} onChange={(e) => setMax(Number(e.target.value))} />
          </label>
        </aside>
        <div>
          <p className="muted" aria-live="polite">{found.length} {found.length === 1 ? 'car' : 'cars'} found</p>
          {dateOk(draft.date) && <p className="when"><Icon name="bookings" /><span>Showing what is free on {shortDate(draft.date)}, {clock(draft.time)}</span>
            <button onClick={() => update({ date: '' })}>Clear date</button></p>}
          {found.length
            ? <div className="grid">{found.map((c) => <CarCard key={c.id} car={c} booked={busy.includes(c.id)} />)}</div>
            : <div className="panel"><p>No cars match. Try a higher price or another type.</p>
                <Button line onClick={() => { setBody(''); setMax(priceCap) }}>Clear filters</Button></div>}
        </div>
      </div>
    </div>
  )
}

export function CarDetails({ car }: { car: Car }) {
  const { update, draft, city } = useStore()
  const booked = useBusy().includes(car.id)
  const [shot, setShot] = useState(0)
  const photo = car.photos[shot]
  const apart = (c: Car) => Math.abs(c.dayRate - car.dayRate)
  const similar = cars.filter((c) => c.id !== car.id).sort((x, y) => apart(x) - apart(y)).slice(0, 3)
  return (
    <div className="wrap">
      <a className="back" href="#cars"><Icon name="back" />All cars</a>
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
          <h2>What's included</h2>
          <ul className="ticks">{car.features.map((f) => <li key={f}><Icon name="check" />{f}</li>)}</ul>
          <h2>Good for</h2>
          <p>{occasions.filter((o) => car.occasions.includes(o.id)).map((o) => o.name).join(', ')}</p>
          <h2>Where</h2>
          <p>{cities.map((c) => c.name).join(', ')}</p>
        </div>
        <aside className="summary buy">
          <p className="price"><b>{naira(car.dayRate)}</b> a day</p>
          <Rates car={car} />
          {booked && <p className="error">Already booked in {city.name} on {shortDate(draft.date)} at {clock(draft.time)}. You can choose another time or city.</p>}
          <Button onClick={() => { update({ carId: car.id }); go('book-package') }}>Book this car<Icon name="next" /></Button>
          <p className="muted">Before package, extras and service fee. Free to cancel up to 48 hours before pickup.</p>
        </aside>
      </div>
      <div className="head"><h2>Similar cars</h2><a href="#cars">All cars</a></div>
      <div className="grid three">{similar.map((c) => <CarCard key={c.id} car={c} />)}</div>
    </div>
  )
}

export function Favourites() {
  const { favourites } = useStore()
  const saved = cars.filter((c) => favourites.includes(c.id))
  if (!saved.length) return <Empty icon="heart" title="No favourites yet"><p>Tap the heart on any car to keep it here.</p><Button href="#cars">Browse cars</Button></Empty>
  return <div className="wrap"><h1>Favourites</h1><div className="grid">{saved.map((c) => <CarCard key={c.id} car={c} />)}</div></div>
}
