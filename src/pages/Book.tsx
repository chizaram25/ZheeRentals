import { useState, type FormEvent, type ReactNode } from 'react'
import { validPhone } from '../../shared/booking.ts'
import { companyOf, durations, extras, findCar, findDuration, findOccasion, occasions, type Car, type Occasion } from '../data'
import { offerFor } from '../../shared/catalog.ts'
import { clock, firstDate, lagosToday, lastDate, longDate, pickupTimes } from '../../shared/dates.ts'
import { naira, packageChange, quote } from '../../shared/pricing.ts'
import { api } from '../api/index.ts'
import { bookingSteps, missingStep, useStore } from '../store'
import { go } from '../router'
import { DateField } from '../Calendar'
import { Button } from '../Button'
import { CarPicture, Empty, Icon } from '../ui'
import { problem, SignIn } from './Account'

function Summary({ car, occasion, dated }: { car: Car; occasion?: Occasion; dated: boolean }) {
  const { draft } = useStore()
  const q = occasion && quote(car, occasion, draft.duration, draft.extras)
  return (
    <aside className="summary" aria-label="Your booking">
      <div className="mini"><CarPicture car={car} /><div><b>{car.name}</b><span>{companyOf(car).name}, {companyOf(car).city}</span><span>{occasion ? `${occasion.name} package` : 'Choose an occasion'}</span></div></div>
      {dated && draft.date && <p className="muted">{longDate(draft.date)}, {clock(draft.time)}</p>}
      {q ? (
        <dl>
          <div><dt>Car, {findDuration(draft.duration).name.toLowerCase()}</dt><dd>{naira(q.hire)}</dd></div>
          {q.adjustment !== 0 && <div><dt>{occasion.name} package</dt><dd>{naira(q.adjustment)}</dd></div>}
          {q.offer && <div className="saving"><dt>{q.offer.name}, {q.offer.percent}% off</dt><dd>{naira(-q.discount)}</dd></div>}
          {q.extras.map((e) => <div key={e.id}><dt>{e.name}</dt><dd>{naira(e.price)}</dd></div>)}
          <div><dt>Service fee</dt><dd>{naira(q.fee)}</dd></div>
          <div className="total"><dt>Total</dt><dd>{naira(q.total)}</dd></div>
        </dl>
      ) : <p className="muted">{naira(car.dayRate)} a day</p>}
    </aside>
  )
}

const offerLine = (occasion: string) => {
  const offer = offerFor(occasion, lagosToday())
  return offer && `${offer.percent}% off if you book by ${longDate(offer.until).replace(/^\w+, /, '')}`
}

const Tile = (p: { type: 'radio' | 'checkbox'; name: string; id: string; checked: boolean; onChange: () => void; image?: string; title: string; line?: string; side?: string }) => (
  <label className="tile" htmlFor={p.id}>
    {p.image && <img src={p.image} alt="" />}
    <span><b>{p.title}</b>{p.line}</span>
    {p.side && <em>{p.side}</em>}
    <input id={p.id} type={p.type} name={p.name} checked={p.checked} onChange={p.onChange} />
  </label>
)

export function BookStep({ route }: { route: string }) {
  const { draft, update, confirm, user, city } = useStore()
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const at = bookingSteps.findIndex((s) => s.route === route)
  const blocked = missingStep(draft, route)
  const car = findCar(draft.carId)

  if (!blocked && route === 'book-checkout' && user === undefined) return null
  if (blocked || !car) {
    return (
      <Empty icon="bookings" title={car ? 'One step to finish first' : 'Choose a car first'}>
        <p>{car ? 'This page needs an earlier answer.' : 'Pick the car you want, then we will take you through the booking.'}</p>
        <Button href={`#${blocked ?? 'cars'}`}>{car ? 'Go to that step' : 'Browse cars'}</Button>
      </Empty>
    )
  }

  const occasion = findOccasion(draft.occasion)
  const title = ['What is the occasion?', 'When do you need it?', 'Make it more special', 'Your details and pickup', 'Check and confirm'][at]

  async function next(e: FormEvent) {
    e.preventDefault()
    if (sending) return
    setSending(true)
    try { await advance() } catch (e) { setError(problem(e)) }
    setSending(false)
  }

  async function advance() {
    const after = bookingSteps[at + 1]?.route
    if (after) {
      const missing = missingStep(draft, after)
      const phoneBad = route === 'book-details' && !validPhone(draft.phone)
      if (phoneBad) return setError('Enter a phone number with 8 to 15 digits, such as 0803 123 4567.')
      if (route === 'book-details' && (draft.name.trim().length < 2 || draft.address.trim().length < 3))
        return setError('Add your name and the street address for pickup.')
      if (missing) return setError(route === 'book-package' ? 'Choose an occasion to continue.' : `Choose a date from ${longDate(firstDate())} onwards.`)
      if (route === 'book-date') {
        const { date, time, duration } = draft
        if ((await api.busy({ date, time, duration })).includes(draft.carId!))
          return setError(`The ${car!.name} is already booked then. Choose another date, time or length.`)
      }
      setError('')
      return go(after)
    }
    await confirm()
    go('booking-confirmed')
  }

  const steps: ReactNode[] = [
    <div className="tiles" key="package" role="radiogroup" aria-label="Occasion">
      {occasions.filter((o) => car.occasions.includes(o.id)).map((o) => (
        <Tile key={o.id} type="radio" name="package" id={`package-${o.id}`} image={o.image} title={`${o.name} package`} line={offerLine(o.id) ?? o.line}
          side={`${naira(car.dayRate + packageChange(o, car.dayRate))} a day`} checked={draft.occasion === o.id} onChange={() => update({ occasion: o.id })} />
      ))}
    </div>,
    <div className="fields" key="date">
      <DateField id="book-date-input" label="Event date" value={draft.date} min={firstDate()} max={lastDate()} onChange={(date) => { update({ date }); setError('') }} />
      <label>Pickup time<select id="book-time" value={draft.time} onChange={(e) => update({ time: e.target.value })}>{pickupTimes.map((t) => <option key={t} value={t}>{clock(t)}</option>)}</select></label>
      <fieldset>
        <legend>How long for?</legend>
        <div className="lengths">
          {durations.map((d) => (
            <label key={d.id}><input type="radio" name="duration" id={`duration-${d.id}`} checked={draft.duration === d.id} onChange={() => update({ duration: d.id })} />
              <span><b>{d.name}</b>{naira(Math.round(car.dayRate * d.share))}</span></label>
          ))}
        </div>
      </fieldset>
    </div>,
    <div className="tiles" key="extras">
      {extras.map((x) => {
        const on = draft.extras.includes(x.id)
        return <Tile key={x.id} type="checkbox" name="extras" id={`extra-${x.id}`} image={x.image} title={x.id === 'decorations' && draft.occasion !== 'wedding' ? 'Flower decorations' : x.name}
          line={x.line} side={`+${naira(x.price)}`} checked={on} onChange={() => update({ extras: on ? draft.extras.filter((i) => i !== x.id) : [...draft.extras, x.id] })} />
      })}
    </div>,
    <div className="fields" key="details">
      <label>Full name<input id="book-name" autoComplete="name" required value={draft.name} onChange={(e) => update({ name: e.target.value })} /></label>
      <label>Phone number<input id="book-phone" type="tel" autoComplete="tel" required placeholder="0803 123 4567" value={draft.phone} onChange={(e) => update({ phone: e.target.value })} /></label>
      <label>Pickup area in {city.name}<select id="book-area" value={draft.area} onChange={(e) => update({ area: e.target.value })}>{city.areas.map((a) => <option key={a}>{a}</option>)}</select></label>
      <label>Street and building<input id="book-address" autoComplete="street-address" required value={draft.address} onChange={(e) => update({ address: e.target.value })} /></label>
      <label className="full">Special requests (optional)<textarea id="book-requests" rows={3} maxLength={200} value={draft.requests} onChange={(e) => update({ requests: e.target.value })} /><small>{draft.requests.length}/200</small></label>
      <p className="full muted">We share these with {companyOf(car).name}, so they can find you on the day.</p>
    </div>,
    <div key="checkout">
      {at === 4 && <dl className="review">
        <div><dt>Car</dt><dd>{car.name} from {companyOf(car).name}</dd><a href="#cars">Change</a></div>
        <div><dt>Occasion</dt><dd>{occasion?.name}</dd><a href="#book-package">Change</a></div>
        <div><dt>When</dt><dd>{longDate(draft.date)}, {clock(draft.time)}</dd><a href="#book-date">Change</a></div>
        <div><dt>Pickup</dt><dd>{draft.address}, {draft.area}, {city.name}</dd><a href="#book-details">Change</a></div>
        <div><dt>Contact</dt><dd>{draft.name}, {draft.phone}</dd><a href="#book-details">Change</a></div>
      </dl>}
      <h2>How would you like to pay?</h2>
      <div className="tiles" role="radiogroup" aria-label="Payment method">
        {([['card', 'Card', 'Visa or Mastercard'], ['bank', 'Bank transfer', 'We send the account details'], ['cash', 'Cash to driver', 'Pay on the day']] as const).map(([id, name, line]) => (
          <Tile key={id} type="radio" name="payment" id={`payment-${id}`} title={name} line={line} checked={draft.payment === id} onChange={() => update({ payment: id })} />
        ))}
      </div>
      <p className="notice"><b>Demo payment.</b> This is a portfolio project, so nothing is charged and no card details are asked for.</p>
    </div>,
  ]

  return (
    <div className="wrap">
      <a className="back" href={at ? `#${bookingSteps[at - 1].route}` : `#car-${car.id}`}><Icon name="back" />{at ? bookingSteps[at - 1].name : car.name}</a>
      <ol className="steps" aria-label="Booking steps">
        {bookingSteps.map((s, i) => <li key={s.route} className={i < at ? 'done' : ''} aria-current={i === at ? 'step' : undefined}>{s.name}</li>)}
      </ol>
      <div className="split">
        {at === 4 && !user ? <SignIn start="up" title="Sign in to finish" /> : <form onSubmit={next} onChange={() => setError('')} noValidate>
          <h1>{title}</h1>
          {steps[at]}
          {error && <p className="error" role="alert">{error}</p>}
          <Button wide disabled={sending}>{sending ? 'One moment…' : at === 4 ? 'Confirm booking' : at === 2 && !draft.extras.length ? 'Continue without extras' : 'Continue'}<Icon name="next" /></Button>
        </form>}
        <Summary car={car} occasion={occasion && car.occasions.includes(occasion.id) ? occasion : undefined} dated={at > 0} />
      </div>
    </div>
  )
}
