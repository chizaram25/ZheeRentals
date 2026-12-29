import { useState } from 'react'
import { FREE_CANCEL_HOURS } from '../../shared/booking.ts'
import { offerFor } from '../../shared/catalog.ts'
import { clock, firstDate, lagosToday, lastDate, pickupTimes } from '../../shared/dates.ts'
import { naira, quote } from '../../shared/pricing.ts'
import { DRIVE_MINUTES } from '../../shared/tracking.ts'
import { cars, cities, durations, extras, findCar, findOccasion, occasions, type DurationId, type ExtraId, type OccasionId } from '../data'
import driver from '../img/driver-door.jpg'
import { CityField } from '../CityField'
import { DateField } from '../Calendar'
import { go } from '../router'
import { useStore } from '../store'
import { Button } from '../Button'
import { HeroVideo } from '../HeroVideo'
import { Icon, Rates } from '../ui'
import { Faq, OfferCards } from './More'

const cheapest = Math.min(...cars.map((c) => c.dayRate))

function Search() {
  const { draft, update } = useStore()
  return (
    <form className="search" onSubmit={(e) => { e.preventDefault(); go(draft.occasion ? `cars-${draft.occasion}` : 'cars') }}>
      <CityField id="home-city" />
      <label>Occasion
        <select id="home-occasion" value={draft.occasion ?? ''} onChange={(e) => update({ occasion: (e.target.value || null) as OccasionId | null })}>
          <option value="">Any occasion</option>
          {occasions.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      </label>
      <DateField id="home-date" label="Date" value={draft.date} min={firstDate()} max={lastDate()} onChange={(date) => update({ date })} />
      <label>Time
        <select id="home-time" value={draft.time} onChange={(e) => update({ time: e.target.value })}>
          {pickupTimes.map((t) => <option key={t} value={t}>{clock(t)}</option>)}
        </select>
      </label>
      <Button>Find a car</Button>
    </form>
  )
}

/** Every car by name, with the chosen one shown large beside the list. */
function Fleet() {
  const { update } = useStore()
  const [id, setId] = useState(cars[0].id)
  const car = findCar(id)!
  return (
    <section className="wrap fleet">
      <div className="head"><h2>Pick your car</h2><a href="#cars">Filter all {cars.length} cars</a></div>
      <div className="fleet-names" role="group" aria-label="Cars">
        {cars.map((c) => (
          <button key={c.id} aria-pressed={c.id === id} onClick={() => setId(c.id)}><b>{c.name}</b><span>{naira(c.dayRate)}</span></button>
        ))}
      </div>
      <div className="fleet-car" aria-live="polite">
        <img loading="lazy" src={car.photos[0].src} alt={car.photos[0].alt} />
        <div className="fleet-about">
          <div>
            <h3>{car.name}</h3>
            <p className="facts"><Icon name="seats" />{car.seats} seats <Icon name="driver" />Driver included <Icon name="car" />{car.body}</p>
            <p>{car.blurb}</p>
          </div>
          <Rates car={car} />
          <div className="actions">
            <Button onClick={() => { update({ carId: car.id }); go('book-package') }}>Book the {car.name}</Button>
            <Button line href={`#car-${car.id}`}>Photos and details</Button>
          </div>
        </div>
      </div>
    </section>
  )
}

/** A live price, worked out by the same rule the server uses. */
function Estimate() {
  const { update } = useStore()
  const [occasionId, setOccasionId] = useState<OccasionId>('wedding')
  const [carId, setCarId] = useState(cars[0].id)
  const [duration, setDuration] = useState<DurationId>('6h')
  const [added, setAdded] = useState<ExtraId[]>([])
  const choices = cars.filter((c) => c.occasions.includes(occasionId))
  const car = choices.find((c) => c.id === carId) ?? choices[0]
  const q = quote(car, findOccasion(occasionId)!, duration, added)
  return (
    <section className="band">
      <div className="wrap estimate">
        <div className="estimate-form">
          <h2>See the full price first</h2>
          <p>Change anything and the total follows. This is what you would pay at checkout.</p>
          <div className="fields">
            <label>Occasion<select id="estimate-occasion" value={occasionId} onChange={(e) => setOccasionId(e.target.value as OccasionId)}>
              {occasions.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
            <label>Car<select id="estimate-car" value={car.id} onChange={(e) => setCarId(e.target.value)}>
              {choices.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
            <fieldset>
              <legend>How long for?</legend>
              <div className="lengths">
                {durations.map((d) => (
                  <label key={d.id}><input type="radio" name="estimate-duration" id={`estimate-${d.id}`} checked={duration === d.id} onChange={() => setDuration(d.id)} />
                    <span><b>{d.name}</b></span></label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>Extras</legend>
              <div className="adds">
                {extras.map((x) => (
                  <label key={x.id}><input type="checkbox" id={`estimate-${x.id}`} checked={added.includes(x.id)}
                    onChange={() => setAdded(added.includes(x.id) ? added.filter((i) => i !== x.id) : [...added, x.id])} />
                    <span>{x.id === 'decorations' ? 'Flower decorations' : x.name}</span><em>{naira(x.price)}</em></label>
                ))}
              </div>
            </fieldset>
          </div>
        </div>
        <div className="summary bill" aria-live="polite">
          <h3>{car.name}</h3>
          <dl>
            <div><dt>Car, {durations.find((d) => d.id === duration)!.name.toLowerCase()}</dt><dd>{naira(q.hire)}</dd></div>
            {q.adjustment !== 0 && <div><dt>{findOccasion(occasionId)!.name} package</dt><dd>{naira(q.adjustment)}</dd></div>}
            {q.offer && <div className="saving"><dt>{q.offer.name}, {q.offer.percent}% off</dt><dd>{naira(-q.discount)}</dd></div>}
            {q.extras.map((e) => <div key={e.id}><dt>{e.id === 'decorations' ? 'Flower decorations' : e.name}</dt><dd>{naira(e.price)}</dd></div>)}
            <div><dt>Service fee</dt><dd>{naira(q.fee)}</dd></div>
            <div className="total"><dt>Total</dt><dd>{naira(q.total)}</dd></div>
          </dl>
          <Button onClick={() => { update({ carId: car.id, occasion: occasionId, duration, extras: added }); go('book-date') }}>Choose a date</Button>
        </div>
      </div>
    </section>
  )
}

const day = [
  ['When you book', 'The car is held for you. Nobody else can take it for that time.'],
  ['The day before', 'Your driver is assigned, and it shows on your booking page.'],
  [`${DRIVE_MINUTES} minutes before pickup`, 'The car sets off and you can follow it on a map, with the minutes left.'],
  ['At pickup', 'Your driver stays with the car for the whole hire.'],
]

export function Home() {
  const { setCity } = useStore()
  return (
    <>
      <section className="hero">
        <HeroVideo />
        <div className="hero-text">
          <h1>Your car and driver for the big day</h1>
          <p>Mercedes, Bentley, <span className="keep">Rolls-Royce</span> and more, driven to your door in Lagos, Abuja or <span className="keep">Port Harcourt</span>. Pick a date and see what is free.</p>
        </div>
        <Search />
      </section>
      <dl className="wrap promise">
        <div><dt>Cars to choose from</dt><dd>{cars.length}</dd></div>
        <div><dt>3 hours, from</dt><dd>{naira(cheapest / 2)}</dd></div>
        <div><dt>Free to cancel, until</dt><dd>{FREE_CANCEL_HOURS} hours before</dd></div>
        <div><dt>Driver</dt><dd>Always included</dd></div>
      </dl>
      <Fleet />
      <section className="wrap">
        <div className="head"><h2>What are you celebrating?</h2></div>
        <div className="occasions">
          {occasions.map((o) => {
            const offer = offerFor(o.id, lagosToday())
            return (
              <a key={o.id} href={`#cars-${o.id}`}>
                <img loading="lazy" src={o.image} alt="" />
                {offer && <em>{offer.percent}% off</em>}
                <span><b>{o.name}</b>{cars.filter((c) => c.occasions.includes(o.id)).length} cars</span>
              </a>
            )
          })}
        </div>
      </section>
      <Estimate />
      <section className="wrap day">
        <img loading="lazy" src={driver} alt="A driver getting out of a black Mercedes outside an office building" />
        <div>
          <h2>What happens on the day</h2>
          <ol>{day.map(([when, what]) => <li key={when}><b>{when}</b><span>{what}</span></li>)}</ol>
        </div>
      </section>
      <section className="wrap">
        <div className="head"><h2>Where we pick up</h2></div>
        <div className="places">
          {cities.map((c) => (
            <div key={c.name}>
              <h3>{c.name}</h3>
              <p>{c.areas.join(', ')}</p>
              <a href="#cars" onClick={() => setCity(c.name)}>Cars in {c.name}<Icon name="next" /></a>
            </div>
          ))}
        </div>
      </section>
      <section className="wrap">
        <div className="head"><h2>Offers</h2><a href="#offers">How offers work</a></div>
        <OfferCards />
      </section>
      <section className="wrap ask-first">
        <div><h2>Before you book</h2><p>Short answers on drivers, cancelling and prices.</p><Button line href="#help">See all questions</Button></div>
        <Faq count={4} />
      </section>
    </>
  )
}
