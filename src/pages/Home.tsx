import { useState } from 'react'
import { FREE_CANCEL_HOURS } from '../../shared/booking.ts'
import { offerFor } from '../../shared/catalog.ts'
import { clock, firstDate, lagosToday, lastDate, pickupTimes } from '../../shared/dates.ts'
import { naira, quote } from '../../shared/pricing.ts'
import { DRIVE_MINUTES } from '../../shared/tracking.ts'
import { cars, cities, companies, companyOf, durations, extras, findOccasion, occasions, type DurationId, type ExtraId, type OccasionId } from '../data'
import driver from '../img/driver-door.jpg'
import { CityField } from '../CityField'
import { CityTabs, CompanyList } from '../Companies'
import { DateField } from '../Calendar'
import { go } from '../router'
import { useStore } from '../store'
import { Button } from '../Button'
import { HeroVideo } from '../HeroVideo'
import { Faq, OfferCards } from './More'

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
      <Button>See companies</Button>
    </form>
  )
}

/** A live price, worked out by the same rule the server uses. */
function Estimate() {
  const { chooseCar, city } = useStore()
  const [occasionId, setOccasionId] = useState<OccasionId>('wedding')
  const [carId, setCarId] = useState(cars[0].id)
  const [duration, setDuration] = useState<DurationId>('6h')
  const [added, setAdded] = useState<ExtraId[]>([])
  const choices = cars.filter((c) => companyOf(c).city === city.name && c.occasions.includes(occasionId))
  const car = choices.find((c) => c.id === carId) ?? choices[0]
  const q = quote(car, findOccasion(occasionId)!, duration, added)
  return (
    <section className="band">
      <div className="wrap estimate">
        <div className="estimate-form">
          <h2>See the full price first</h2>
          <p>Change anything and the total follows. This is what you would pay at checkout.</p>
          <div className="fields">
            <CityField id="estimate-city" />
            <label>Occasion<select id="estimate-occasion" value={occasionId} onChange={(e) => setOccasionId(e.target.value as OccasionId)}>
              {occasions.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
            <label className="full">Car<select id="estimate-car" value={car.id} onChange={(e) => setCarId(e.target.value)}>
              {choices.map((c) => <option key={c.id} value={c.id}>{c.name}, {companyOf(c).name}</option>)}</select></label>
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
          <div><h3>{car.name}</h3><p className="muted">{companyOf(car).name}, {city.name}</p></div>
          <dl>
            <div><dt>Car, {durations.find((d) => d.id === duration)!.name.toLowerCase()}</dt><dd>{naira(q.hire)}</dd></div>
            {q.adjustment !== 0 && <div><dt>{findOccasion(occasionId)!.name} package</dt><dd>{naira(q.adjustment)}</dd></div>}
            {q.offer && <div className="saving"><dt>{q.offer.name}, {q.offer.percent}% off</dt><dd>{naira(-q.discount)}</dd></div>}
            {q.extras.map((e) => <div key={e.id}><dt>{e.id === 'decorations' ? 'Flower decorations' : e.name}</dt><dd>{naira(e.price)}</dd></div>)}
            <div><dt>Service fee</dt><dd>{naira(q.fee)}</dd></div>
            <div className="total"><dt>Total</dt><dd>{naira(q.total)}</dd></div>
          </dl>
          <Button onClick={() => { chooseCar(car.id, { occasion: occasionId, duration, extras: added }); go('book-date') }}>Choose a date</Button>
        </div>
      </div>
    </section>
  )
}

const day = [
  ['When you book', 'The company holds the car for you. Nobody else can take it for that time.'],
  ['The day before', 'The company assigns your driver, and it shows on your booking page.'],
  [`${DRIVE_MINUTES} minutes before pickup`, 'The car sets off and you can follow it on a map, with the minutes left.'],
  ['At pickup', 'Your driver stays with the car for the whole hire.'],
]

export function Home() {
  const { city, company } = useStore()
  const here = cars.filter((c) => companyOf(c).city === city.name)
  const cheapest = Math.min(...cars.map((c) => c.dayRate))
  return (
    <>
      <section className="hero">
        <HeroVideo />
        <div className="hero-text">
          <h1>Your car and driver for the big day</h1>
          <p>Book from car rental companies in Lagos, Abuja and <span className="keep">Port Harcourt</span>. Pick a city to see who is there and what is free.</p>
        </div>
        <Search />
      </section>
      <dl className="wrap promise">
        <div><dt>In {cities.length} cities</dt><dd>{companies.length} rental companies</dd></div>
        <div><dt>{cars.length} cars, 3 hours from</dt><dd>{naira(cheapest / 2)}</dd></div>
        <div><dt>Free to cancel, until</dt><dd>{FREE_CANCEL_HOURS} hours before</dd></div>
        <div><dt>Driver</dt><dd>Always included</dd></div>
      </dl>
      <section className="wrap">
        <div className="head"><h2>Choose a rental company</h2><a href="#cars">Filter all cars in {city.name}</a></div>
        <CityTabs />
        <CompanyList key={city.name} />
        <p className="muted">Pickup in {city.areas.slice(0, -1).join(', ')} and {city.areas.at(-1)}.</p>
      </section>
      <section className="wrap">
        <div className="head"><h2>What are you celebrating?</h2><span className="muted">Cars in {city.name}</span></div>
        <div className="occasions">
          {occasions.map((o) => {
            const offer = offerFor(o.id, lagosToday())
            return (
              <a key={o.id} href={`#cars-${o.id}`}>
                <img loading="lazy" src={o.image} alt="" />
                {offer && <em>{offer.percent}% off</em>}
                <span><b>{o.name}</b>{here.filter((c) => c.occasions.includes(o.id)).length} cars</span>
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
        <div className="head"><h2>Offers</h2><a href="#offers">How offers work</a></div>
        <OfferCards />
      </section>
      <section className="wrap ask-first">
        <div><h2>Before you book</h2><p>Short answers on drivers, cancelling and prices.</p><Button line href="#help">See all questions</Button></div>
        <Faq count={4} />
      </section>
      <section className="band">
        <div className="wrap invite">
          <div><h2>Do you run a car rental company?</h2><p>List your cars in Lagos, Abuja or Port Harcourt, set your own prices, and see every booking in one place.</p></div>
          <Button href={company ? '#my-company' : '#join'}>{company ? 'Go to your dashboard' : 'Register your company'}</Button>
        </div>
      </section>
    </>
  )
}
