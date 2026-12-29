import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { canCancel, type Booking } from '../../shared/booking.ts'
import { clock, longDate } from '../../shared/dates.ts'
import { naira } from '../../shared/pricing.ts'
import { DRIVE_MINUTES, stages, stageTimes, track } from '../../shared/tracking.ts'
import { cityOf, companies, findCar, findDuration, findOccasion } from '../data'
import { useStore } from '../store'
import { Button } from '../Button'
import { CarPicture, Empty, Icon } from '../ui'
import { problem, SignIn } from './Account'

// The map code is only fetched by people who open a booking.
const LiveMap = lazy(() => import('../map/LiveMap'))

/** The car as it was booked. Its company may have hidden or removed it since. */
function booked(b: Booking) {
  const car = findCar(b.carId), owner = companies.find((c) => c.id === car?.company)
  return { name: b.carName ?? car?.name ?? 'Your car', photos: car?.photos ?? [], company: b.companyName ?? owner?.name ?? 'The rental company', from: owner?.area ?? cityOf(b.area).areas[0] }
}

const Facts = ({ b }: { b: Booking }) => (
  <dl>
    <div><dt>Rental company</dt><dd>{booked(b).company}</dd></div>
    {b.companyPhone && <div><dt>Company phone</dt><dd><a href={`tel:${b.companyPhone.replace(/[^+\d]/g, '')}`}>{b.companyPhone}</a></dd></div>}
    <div><dt>Occasion</dt><dd>{findOccasion(b.occasion)?.name}</dd></div>
    <div><dt>Date</dt><dd>{longDate(b.date)}</dd></div>
    <div><dt>Pickup time</dt><dd>{clock(b.time)}, {findDuration(b.duration).name.toLowerCase()}</dd></div>
    <div><dt>Pickup</dt><dd>{b.address}, {b.area}, {cityOf(b.area).name}</dd></div>
    <div><dt>Booking number</dt><dd>{b.number}</dd></div>
    <div className="total"><dt>Total</dt><dd>{naira(b.total)}</dd></div>
  </dl>
)

export function Confirmed() {
  const { confirmed: b } = useStore()
  if (!b) return <Bookings />
  const car = booked(b)
  return (
    <section className="confirmed">
      <span className="tick"><Icon name="check" /></span>
      <h1>Booking confirmed</h1>
      <p>Thank you, {b.name.split(' ')[0]}. {car.company} has reserved your {car.name}.</p>
      <div className="summary"><CarPicture car={car} /><Facts b={b} /></div>
      <Button href={`#booking-${b.number}`}>View and track booking</Button>
      <a className="plain" href="#home">Back to home</a>
    </section>
  )
}

/** The signed-in visitor's bookings, or the page to show instead while there are none. */
function useBookings(title: string) {
  const { user, loadBookings } = useStore()
  const [list, setList] = useState<Booking[]>()
  const [error, setError] = useState('')
  const email = user?.email
  useEffect(() => {
    if (email) loadBookings().then(setList, (e) => setError(problem(e)))
    // Reload only when a different person signs in.
  }, [email])

  const page = (instead: ReactNode) => ({ instead, list: [] as Booking[], setList })
  if (user === undefined) return page(null)
  if (!user) return page(<div className="narrow"><SignIn title={title} /></div>)
  if (error) return page(<Empty icon="bookings" title="We could not load your bookings"><p>{error}</p></Empty>)
  if (!list) return page(<p className="wrap muted">Loading your bookings…</p>)
  if (!list.length) return page(<Empty icon="bookings" title="No bookings yet"><p>Your bookings will appear here once you confirm one.</p><Button href="#cars">Browse cars</Button></Empty>)
  return { list, setList, instead: undefined }
}

export function Bookings() {
  const { list, instead } = useBookings('Sign in to see your bookings')
  if (instead !== undefined) return instead
  return (
    <div className="wrap">
      <h1>My bookings</h1>
      <div className="grid two">
        {list.map((b) => {
          const car = booked(b)
          return (
            <article className="summary" key={b.number}>
              <div className="mini"><CarPicture car={car} /><div><b>{car.name}</b><span>{status(b)}</span></div></div>
              <Facts b={b} />
              <Button line href={`#booking-${b.number}`}>View booking</Button>
            </article>
          )
        })}
      </div>
    </div>
  )
}

const minutes = (n: number) => `${n} ${n === 1 ? 'minute' : 'minutes'}`

export function status(b: Booking) {
  if (b.status === 'cancelled') return 'Cancelled'
  const { stage, minutesAway } = track(b, new Date())
  return stage === 2 ? `Car on the way, ${minutes(minutesAway)} left` : stages[stage]
}

export function BookingPage({ number }: { number: string }) {
  const { list, setList, instead } = useBookings('Sign in to see this booking')
  if (instead !== undefined) return instead
  const b = list.find((x) => x.number === number)
  if (!b) return <Empty icon="bookings" title="We could not find that booking"><p>It may belong to another account.</p><Button href="#bookings">My bookings</Button></Empty>
  const car = booked(b)
  return (
    <div className="wrap">
      <a className="back" href="#bookings"><Icon name="back" />My bookings</a>
      <div className="split">
        <div>
          <h1>{car.name}</h1>
          {b.status === 'cancelled' ? <p className="lead">This booking was cancelled. The car is free for someone else.</p> : <Tracking b={b} />}
        </div>
        <aside className="summary">
          <CarPicture car={car} />
          <Facts b={b} />
          <Cancel b={b} onChange={(next) => setList(list.map((x) => (x.number === next.number ? next : x)))} />
        </aside>
      </div>
    </div>
  )
}

const MINUTE = 60_000
const DEMO_SECONDS = 24

/** Follows the clock. The demo drives the whole trip in a few seconds. */
function Tracking({ b }: { b: Booking }) {
  const car = booked(b)
  const [now, setNow] = useState(() => new Date())
  const [playing, setPlaying] = useState(false)
  const times = stageTimes(b)

  useEffect(() => {
    if (!playing) {
      const tick = () => setNow(new Date())
      tick()
      const timer = setInterval(tick, 1000)
      return () => clearInterval(timer)
    }
    const from = times.leaving.getTime(), trip = times.pickup.getTime() - from
    const began = performance.now()
    let frame = requestAnimationFrame(function step(at) {
      const done = Math.max(0, at - began) / 1000 / DEMO_SECONDS
      setNow(new Date(from + Math.min(done, 1) * trip))
      // Stay at the door for a moment before going back to the real time.
      if (done < 1.25) frame = requestAnimationFrame(step)
      else setPlaying(false)
    })
    return () => cancelAnimationFrame(frame)
  }, [playing, b.number])

  const { stage, minutesAway, travelled } = track(b, now)
  const leaves = clock(new Date(times.leaving.getTime() + 60 * MINUTE).toISOString().slice(11, 16)) // Lagos is an hour ahead of UTC
  const [big, small] = [
    [`Sets off at ${leaves}`, longDate(b.date)],
    [`Sets off at ${leaves}`, `Your driver is assigned. Pickup is at ${clock(b.time)}.`],
    [`${minutes(minutesAway)} away`, `Your ${car.name} is on the way and arrives at ${clock(b.time)}.`],
    ['Your car is here', `Your driver is waiting in ${b.area}.`],
    ['Trip finished', 'Thank you for choosing ZheeRentals.'],
  ][stage]
  const lines = [
    'We have your booking and the car is reserved.',
    'Assigned the day before your event.',
    stage === 2 ? `Arriving in ${minutes(minutesAway)}` : `Sets off about ${DRIVE_MINUTES} minutes before pickup.`,
    `Pickup at ${clock(b.time)}, ${longDate(b.date)}`,
    'Thank you for choosing ZheeRentals.',
  ]
  return (
    <>
      <section className="tracker" aria-label="Follow your car">
        <div className="eta">
          <p role="status"><b>{big}</b><span>{small}</span></p>
          <Button line onClick={() => setPlaying(!playing)}>{playing ? 'Stop the demo' : 'Play a demo trip'}</Button>
        </div>
        <Suspense fallback={<div className="map" />}><LiveMap from={car.from} company={car.company} area={b.area} travelled={travelled} moving={stage === 2} /></Suspense>
        <p className="muted">This is a portfolio project, so the car is simulated: it follows the clock along the real roads. The pin marks the area, not your exact address.</p>
      </section>
      <ol className="stages">
        {stages.map((name, i) => (
          <li key={name} className={i < stage || stage === 4 ? 'done' : ''} aria-current={i === stage ? 'step' : undefined}>
            <span><Icon name="check" /></span><div><b>{name}</b><p>{lines[i]}</p></div>
          </li>
        ))}
      </ol>
    </>
  )
}

function Cancel({ b, onChange }: { b: Booking; onChange: (b: Booking) => void }) {
  const { cancel } = useStore()
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')
  if (b.status === 'cancelled') return null
  if (!canCancel(b)) return track(b, new Date()).stage < 3 ? <p className="muted">Pickup is less than 48 hours away, so this can no longer be cancelled online.</p> : null
  return (
    <>
      {error && <p className="error" role="alert">{error}</p>}
      {asking
        ? <div className="ask"><p>Cancel this booking?</p>
            <Button onClick={() => cancel(b.number).then(onChange, (e) => setError(problem(e)))}>Yes, cancel</Button>
            <Button line onClick={() => setAsking(false)}>Keep it</Button></div>
        : <Button line onClick={() => setAsking(true)}>Cancel booking</Button>}
    </>
  )
}
