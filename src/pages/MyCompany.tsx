import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import type { Booking } from '../../shared/booking.ts'
import { MAX_FEATURES, MAX_PHOTOS, splitBookings, type Applicant, type CarInput, type CompanyInput, type Garage, type OwnCar } from '../../shared/company.ts'
import { clock, lagosToday, longDate, shortDate } from '../../shared/dates.ts'
import { naira } from '../../shared/pricing.ts'
import { isPreview } from '../api/index.ts'
import { bodyTypes, cities, extras, findDuration, findOccasion, occasions, type BodyType, type OccasionId } from '../data'
import { shrink } from '../photo'
import { go } from '../router'
import { useStore } from '../store'
import { Button } from '../Button'
import { CarPicture, Empty, Icon, Rates } from '../ui'
import { problem, SignIn } from './Account'
import { status } from './Bookings'

const joining = [
  ['Register', 'Create a login, then add your company, city and phone number.'],
  ['Add your cars', 'Photos, a day rate and the occasions each car is for.'],
  ['We check your company', 'Customers can see your cars once it is approved.'],
  ['Get bookings', 'See who booked, when, and where to pick them up.'],
]

/** A form that shows what went wrong and cannot be sent twice. */
function useSending(work: () => Promise<void>) {
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  async function send(e: FormEvent) {
    e.preventDefault()
    if (sending) return
    setSending(true)
    setError('')
    try { await work() } catch (e) { setError(problem(e)) }
    setSending(false)
  }
  return { send, sending, setError, note: error && <p className="error" role="alert">{error}</p> }
}

function CompanyForm({ old, action, onDone }: { old?: CompanyInput; action: string; onDone: (g: Garage) => void }) {
  const { saveCompany, city } = useStore()
  const [form, setForm] = useState<CompanyInput>(old ?? { name: '', city: city.name, area: city.areas[0], phone: '', about: '' })
  const { send, sending, setError, note } = useSending(async () => onDone(await saveCompany(form)))
  const set = (patch: Partial<CompanyInput>) => setForm({ ...form, ...patch })
  const areas = cities.find((c) => c.name === form.city)!.areas
  return (
    <form className="company-form" onSubmit={send} onChange={() => setError('')} noValidate>
      <div className="fields">
        <label className="full">Company name<input id="company-name" autoComplete="organization" maxLength={60} value={form.name} onChange={(e) => set({ name: e.target.value })} /></label>
        <label>City<select id="company-city" disabled={!!old} value={form.city} onChange={(e) => set({ city: e.target.value, area: cities.find((c) => c.name === e.target.value)!.areas[0] })}>
          {cities.map((c) => <option key={c.name}>{c.name}</option>)}</select>{old && <small>Your cars can only be booked here.</small>}</label>
        <label>Where you keep your cars<select id="company-area" value={form.area} onChange={(e) => set({ area: e.target.value })}>{areas.map((a) => <option key={a}>{a}</option>)}</select></label>
        <label className="full">Phone number<input id="company-phone" type="tel" autoComplete="tel" placeholder="0803 123 4567" value={form.phone} onChange={(e) => set({ phone: e.target.value })} /><small>Shown to customers after they book one of your cars.</small></label>
        <label className="full">About your company<textarea id="company-about" rows={2} maxLength={120} placeholder="What you are known for, in one sentence" value={form.about} onChange={(e) => set({ about: e.target.value })} /><small>{form.about.length}/120</small></label>
      </div>
      {note}
      <Button wide disabled={sending}>{sending ? 'One moment…' : action}</Button>
    </form>
  )
}

/** Where rental companies sign in or register. */
export function Join({ start }: { start: 'in' | 'up' }) {
  const { user, company, signOut } = useStore()
  useEffect(() => { if (company) go('my-company') }, [company])
  useEffect(() => { scrollTo(0, 0) }, [user?.email]) // the next form starts at the top
  if (user === undefined || company) return null
  return (
    <div className="wrap join">
      <div className="panel">
        {user ? (
          <>
            <h2>Add your company</h2>
            <p className="muted">You are signed in as {user.email}. This becomes the login for your company's dashboard.</p>
            <CompanyForm action="Open my dashboard" onDone={() => go('my-company')} />
            <div className="manage"><button onClick={() => { signOut() }}>Use a different account</button></div>
          </>
        ) : <SignIn start={start} title="Company login" register="Register company" />}
      </div>
      <div>
        <h1>For car rental companies</h1>
        <p className="lead">Sign in to your dashboard to add cars, change prices and see who has booked. New here? Register your company first.</p>
        <ol className="joining">{joining.map(([what, how]) => <li key={what}><b>{what}</b><span>{how}</span></li>)}</ol>
      </div>
    </div>
  )
}

export function MyCompany({ route }: { route: string }) {
  const { user, loadGarage } = useStore()
  const [garage, setGarage] = useState<Garage>()
  const [error, setError] = useState('')
  const load = () => loadGarage().then(setGarage, (e) => setError(problem(e)))
  const email = user?.email
  useEffect(() => { if (email) load() }, [email, route])

  if (user === undefined) return null
  if (!user) return <Join start="in" />
  if (error) return <Empty icon="car" title="We could not load your company"><p>{error}</p></Empty>
  if (!garage) return <p className="wrap muted">Loading your company…</p>
  const { company, cars, bookings } = garage
  if (!company) return <Empty icon="car" title="Add your company first"><p>It takes a few minutes.</p><Button href="#join">Add my company</Button></Empty>

  if (route === 'my-company-new-car') return <CarForm key="new" />
  if (route.startsWith('my-company-car-')) {
    const car = cars.find((c) => `my-company-car-${c.id}` === route)
    return car ? <CarForm key={car.id} old={car} /> : <Empty icon="car" title="We could not find that car"><Button href="#my-company-cars">Your cars</Button></Empty>
  }
  const title = { 'my-company-cars': 'Your cars', 'my-company-bookings': 'Bookings', 'my-company-details': 'Company details' }[route]
  return (
    <div className="wrap">
      <div className="head"><div>{title && <p className="muted">{company.name}</p>}<h1>{title ?? company.name}</h1>{!title && <p className="muted">Company dashboard, {company.area}, {company.city}</p>}</div>
        {company.status === 'live' && cars.some((c) => !c.hidden) && <a href={`#company-${company.id}`}>See it as a customer</a>}</div>
      {company.status === 'waiting' && <p className="notice"><b>Waiting for approval.</b> Customers can't see your company yet. You can add your cars now, so everything is ready.</p>}
      {company.status === 'paused' && <p className="notice"><b>Not showing.</b> Your company has been taken off the site for now. Bookings already made still stand.</p>}
      {route === 'my-company-bookings' ? <Hires list={bookings} />
        : route === 'my-company-details' ? <Details company={company} onSaved={setGarage} />
        : route === 'my-company-cars' ? <Fleet cars={cars} reload={load} />
        : <Overview cars={cars} bookings={bookings} />}
    </div>
  )
}

const FirstCar = () => (
  <div className="panel start"><Icon name="car" /><h2>Add your first car</h2><p>You need a photo, a day rate and a short description.</p><Button href="#my-company-new-car">Add a car</Button></div>
)

/** The first thing a company sees: how it is doing, and what is next. */
function Overview({ cars, bookings }: { cars: OwnCar[]; bookings: Booking[] }) {
  const { coming } = splitBookings(bookings, lagosToday()), next = coming[0]
  const showing = cars.filter((c) => !c.hidden).length
  if (!cars.length) return <FirstCar />
  return (
    <>
      <dl className="stats">
        <div><dt>Bookings coming up</dt><dd>{coming.length}</dd></div>
        <div><dt>Worth in total</dt><dd>{naira(coming.reduce((sum, b) => sum + b.total, 0))}</dd></div>
        <div><dt>Next pickup</dt><dd>{next ? `${shortDate(next.date)}, ${clock(next.time)}` : 'None yet'}</dd></div>
        <div><dt>{showing === cars.length ? 'Cars' : `Cars not hidden, of ${cars.length}`}</dt><dd>{showing}</dd></div>
      </dl>
      <div className="actions"><Button href="#my-company-new-car"><Icon name="plus" />Add a car</Button><Button line href="#my-company-cars">Edit or delete cars</Button></div>
      <div className="head"><h2>Next bookings</h2>{bookings.length > 0 && <a href="#my-company-bookings">All bookings</a>}</div>
      {coming.length ? <div className="grid two">{coming.slice(0, 2).map((b) => <Hire key={b.number} b={b} />)}</div>
        : <div className="panel"><p>When a customer books one of your cars, it shows here with their phone number and pickup address.</p></div>}
    </>
  )
}

function Details({ company, onSaved }: { company: CompanyInput; onSaved: (g: Garage) => void }) {
  const { signOut, user } = useStore()
  const [saved, setSaved] = useState(false)
  return <div className="panel slim"><CompanyForm old={company} action="Save details" onDone={(g) => { onSaved(g); setSaved(true) }} />{saved && <p className="fine" role="status">Details saved.</p>}
    <div className="manage"><p className="muted">Signed in as {user?.email}</p><a href="#account-settings">Change password</a><button onClick={() => { signOut().then(() => go('join-sign-in')) }}>Sign out</button></div></div>
}

function Fleet({ cars, reload }: { cars: OwnCar[]; reload: () => void }) {
  const { hideCar, deleteCar } = useStore()
  const [asking, setAsking] = useState('')
  const [error, setError] = useState<{ id: string; text: string }>()
  const act = (id: string, work: Promise<void>) => {
    setError(undefined)
    work.then(() => { setAsking(''); reload() }, (e) => { setAsking(''); setError({ id, text: problem(e) }) })
  }
  if (!cars.length) return <FirstCar />
  return (
    <>
      <div className="head"><p className="muted">{cars.length} {cars.length === 1 ? 'car' : 'cars'}</p><Button href="#my-company-new-car"><Icon name="plus" />Add a car</Button></div>
      <div className="grid">
        {cars.map((c) => (
          <article className={c.hidden ? 'card booked' : 'card'} key={c.id}>
            <CarPicture car={c} />
            {c.hidden && <span className="badge">Hidden</span>}
            <div className="body">
              <h3>{c.name}</h3>
              <p className="facts"><Icon name="seats" />{c.seats} seats</p>
              <p className="price"><b>{naira(c.dayRate)}</b> a day</p>
              <div className="manage">
                {error?.id === c.id && <p className="error" role="alert">{error.text}</p>}
                {asking === c.id
                  ? <><p>Delete the {c.name} for good?</p><button onClick={() => act(c.id, deleteCar(c.id))}>Yes, delete</button><button onClick={() => setAsking('')}>Keep it</button></>
                  : <><a href={`#my-company-car-${c.id}`} aria-label={`Edit ${c.name}`}>Edit</a>
                      <button aria-label={`${c.hidden ? 'Show' : 'Hide'} ${c.name}`} onClick={() => act(c.id, hideCar(c.id, !c.hidden))}>{c.hidden ? 'Show' : 'Hide'}</button>
                      <button aria-label={`Delete ${c.name}`} onClick={() => setAsking(c.id)}>Delete</button></>}
              </div>
            </div>
          </article>
        ))}
      </div>
    </>
  )
}

const payments = { card: 'Card (demo, nothing charged)', bank: 'Bank transfer (demo, nothing charged)', cash: 'Cash to driver' }

const Hire = ({ b }: { b: Booking }) => (
  <article className="summary hire">
    <div><h3>{b.carName}</h3><span className={b.status === 'cancelled' ? 'muted' : 'state'}>{status(b)}</span></div>
    <p><b>{longDate(b.date)}, {clock(b.time)}</b><br />{findDuration(b.duration).name}, {findOccasion(b.occasion)?.name.replace(/^[A-Z](?=[a-z])/, (l) => l.toLowerCase())}</p>
    <dl>
      <div><dt>Customer</dt><dd>{b.name}</dd></div>
      <div><dt>Phone</dt><dd><a href={`tel:${b.phone.replace(/[^+\d]/g, '')}`}>{b.phone}</a></dd></div>
      <div><dt>Pickup</dt><dd>{b.address}, {b.area}</dd></div>
      {b.extras.length > 0 && <div><dt>Extras</dt><dd>{extras.filter((x) => b.extras.includes(x.id)).map((x) => x.name).join(', ')}</dd></div>}
      {b.requests && <div><dt>Requests</dt><dd>{b.requests}</dd></div>}
      <div><dt>Payment</dt><dd>{payments[b.payment]}</dd></div>
      <div><dt>Booking number</dt><dd>{b.number}</dd></div>
      <div className="total"><dt>Total</dt><dd>{naira(b.total)}</dd></div>
    </dl>
  </article>
)

function Hires({ list }: { list: Booking[] }) {
  if (!list.length) return <div className="panel start"><Icon name="bookings" /><h2>No bookings yet</h2><p>When a customer books one of your cars, you will see the date, the pickup address and their phone number here.</p></div>
  const { coming, rest } = splitBookings(list, lagosToday())
  const group = (title: string, some: Booking[]) => some.length > 0 && <><h2>{title}</h2><div className="grid two">{some.map((b) => <Hire key={b.number} b={b} />)}</div></>
  return <>{group('Coming up', coming)}{group('Past and cancelled', rest)}</>
}

/** The photos of a car. The first is the one customers see in lists. */
function Photos({ list, onChange, onError }: { list: string[]; onChange: (next: string[]) => void; onError: (text: string) => void }) {
  const [busy, setBusy] = useState(false)
  async function add(files: FileList | null) {
    if (!files?.length) return
    setBusy(true)
    onError('')
    const next = [...list]
    try {
      for (const file of [...files].slice(0, MAX_PHOTOS - list.length)) next.push(await shrink(file))
      if (files.length > MAX_PHOTOS - list.length) onError(`Each car can have ${MAX_PHOTOS} photos, so we left out the rest.`)
    } catch (e) { onError((e as Error).message) }
    onChange(next)
    setBusy(false)
  }
  return (
    <fieldset>
      <legend>Photos</legend>
      <div className="photos">
        {list.map((src, i) => (
          <div key={src}><img src={src} alt={`Photo ${i + 1}`} />{i === 0 && list.length > 1 && <span>Main</span>}
            <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => onChange(list.filter((p) => p !== src))}><Icon name="close" /></button></div>
        ))}
        {list.length < MAX_PHOTOS && (
          <label><input id="car-photos" type="file" accept="image/*" multiple disabled={busy} onChange={(e) => { add(e.target.files); e.target.value = '' }} />
            <Icon name="plus" />{busy ? 'Adding…' : list.length ? 'Add another' : 'Add photos'}</label>
        )}
      </div>
      <small>Up to {MAX_PHOTOS}. The first one is shown in lists.</small>
    </fieldset>
  )
}

interface CarFields { name: string; body: BodyType | ''; seats: string; dayRate: string; blurb: string; features: string; occasions: OccasionId[]; photos: string[] }

function CarForm({ old }: { old?: OwnCar }) {
  const { saveCar } = useStore()
  const [form, setForm] = useState<CarFields>(old
    ? { ...old, seats: String(old.seats), dayRate: String(old.dayRate), features: old.features.join('\n'), photos: old.photos.map((p) => p.src) }
    : { name: '', body: '', seats: '', dayRate: '', blurb: '', features: '', occasions: [], photos: [] })
  const set = (patch: Partial<CarFields>) => setForm((f) => ({ ...f, ...patch }))
  const [typing, setTyping] = useState(false) // commas only appear afterwards, so the cursor never jumps
  const rate = Number(form.dayRate.replace(/\D/g, ''))
  const { send, sending, setError, note } = useSending(async () => {
    const { name, body, blurb, occasions, photos } = form
    await saveCar({ name, body, blurb, occasions, photos, seats: Number(form.seats), dayRate: rate, features: form.features.split('\n') } as CarInput, old?.id)
    go('my-company-cars')
  })
  return (
    <div className="wrap">
      <a className="back" href="#my-company-cars"><Icon name="back" />Your cars</a>
      <h1>{old ? `Edit ${old.name}` : 'Add a car'}</h1>
      <div className="split">
        <form onSubmit={send} onChange={() => setError('')} noValidate>
          <Photos list={form.photos} onChange={(photos) => set({ photos })} onError={setError} />
          <div className="fields">
            <label className="full">Make and model<input id="car-name" maxLength={60} placeholder="Toyota Prado" value={form.name} onChange={(e) => set({ name: e.target.value })} /></label>
            <label>Type<select id="car-body" value={form.body} onChange={(e) => set({ body: e.target.value as BodyType })}><option value="" disabled>Choose a type</option>{bodyTypes.map((b) => <option key={b}>{b}</option>)}</select></label>
            <label>Passenger seats<input id="car-seats" inputMode="numeric" maxLength={2} placeholder="4" value={form.seats} onChange={(e) => set({ seats: e.target.value.replace(/\D/g, '') })} /></label>
            <label className="full">Price for a full day, driver included<span className="money"><i>₦</i><input id="car-rate" inputMode="numeric" maxLength={12} placeholder="250,000" value={typing || !rate ? form.dayRate : rate.toLocaleString('en-US')}
                onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} onChange={(e) => set({ dayRate: e.target.value.replace(/\D/g, '') })} /></span>
              <small>Shorter hires are worked out from this. ZheeRentals adds its own service fee and offers.</small></label>
            <label className="full">Description<textarea id="car-blurb" rows={2} maxLength={200} placeholder="The colour, the comfort, and what it is best for" value={form.blurb} onChange={(e) => set({ blurb: e.target.value })} /><small>{form.blurb.length}/200</small></label>
            <label className="full">What's included (optional)<textarea id="car-features" rows={3} placeholder={'Leather interior\nClimate control'} value={form.features} onChange={(e) => set({ features: e.target.value })} /><small>One on each line, up to {MAX_FEATURES}.</small></label>
            <fieldset>
              <legend>Good for</legend>
              <div className="adds">
                {occasions.map((o) => <label key={o.id}><input type="checkbox" id={`car-for-${o.id}`} checked={form.occasions.includes(o.id)}
                  onChange={() => set({ occasions: form.occasions.includes(o.id) ? form.occasions.filter((x) => x !== o.id) : [...form.occasions, o.id] })} /><span>{o.name}</span></label>)}
              </div>
            </fieldset>
          </div>
          {note}
          <Button wide disabled={sending}>{sending ? 'Saving…' : old ? 'Save changes' : 'Add this car'}</Button>
        </form>
        <aside className="summary buy-preview" aria-label="How customers will see it">
          <p className="muted">How customers will see it</p>
          <CarPicture car={{ photos: form.photos.slice(0, 1).map((src) => ({ src, alt: '' })) }} />
          <h2>{form.name || 'Make and model'}</h2>
          {form.blurb && <p className="blurb">{form.blurb}</p>}
          {rate > 0 && <><p className="price"><b>{naira(rate)}</b> a day</p><Rates car={{ dayRate: rate }} /></>}
        </aside>
      </div>
    </div>
  )
}

const states: Record<string, string> = { waiting: 'Waiting for you', live: 'Showing to customers', paused: 'Not showing' }

/** Where the site owner lets companies in. */
export function Approve() {
  const { user, owner, loadApplicants, setLive } = useStore()
  const [list, setList] = useState<Applicant[]>()
  const [error, setError] = useState('')
  const load = () => loadApplicants().then(setList, (e) => setError(problem(e)))
  useEffect(() => { if (owner) load() }, [owner])
  if (user === undefined) return null
  if (!user) return <div className="narrow"><SignIn title="Sign in to approve companies" /></div>
  if (!owner) return <Empty icon="profile" title="This page is for the site owner"><p>{isPreview ? 'Companies in this preview go live by themselves.' : 'Sign in with the owner\'s account to approve companies.'}</p><Button href="#home">Home</Button></Empty>
  const change = (id: string, live: boolean) => { setError(''); setLive(id, live).then(load, (e) => setError(problem(e))) }
  const row = ({ company, email, cars }: Applicant): ReactNode => (
    <article className="summary applicant" key={company.id}>
      <div><h2>{company.name}</h2><span className="muted">{states[company.status]}</span></div>
      <p>{company.about}</p>
      <p className="muted">{company.area}, {company.city}. <a href={`tel:${company.phone.replace(/[^+\d]/g, '')}`}>{company.phone}</a>, <a href={`mailto:${email}`}>{email}</a></p>
      {cars.length ? <ul>{cars.map((c) => <li key={c.id}><CarPicture car={c} /><b>{c.name}</b><span>{naira(c.dayRate)} a day{c.hidden && ', hidden'}</span><span>{c.blurb}</span></li>)}</ul> : <p className="muted">No cars yet, so customers would not see it.</p>}
      <div className="actions">{company.status === 'live'
        ? <Button line onClick={() => change(company.id, false)}>Take off the site</Button>
        : <Button onClick={() => change(company.id, true)}>Approve {company.name}</Button>}</div>
    </article>
  )
  return (
    <div className="wrap">
      <a className="back" href="#profile"><Icon name="back" />Profile</a>
      <h1>Companies that joined</h1>
      <p className="lead">Check that each one is a real company before you approve it. Nobody has confirmed the phone number or email.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {list && !list.length && <p>No company has joined yet.</p>}
      {list && [...list].sort((a, b) => Number(b.company.status === 'waiting') - Number(a.company.status === 'waiting')).map(row)}
    </div>
  )
}
