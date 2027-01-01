import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { readAccount, type Booking } from '../../shared/booking.ts'
import { allChecked, checks, MAX_FEATURES, MAX_PHOTOS, readCompany, readProof, splitBookings, type Applicant, type CarInput, type CheckId, type CompanyInput, type Garage, type OwnCar, type OwnCompany, type Proof } from '../../shared/company.ts'
import { clock, lagosToday, longDate, shortDate } from '../../shared/dates.ts'
import { naira } from '../../shared/pricing.ts'
import { isPreview } from '../api/index.ts'
import { bodyTypes, cities, extras, findDuration, findOccasion, occasions, type BodyType, type OccasionId } from '../data'
import { shrink } from '../photo'
import { go, installed, landing, leave } from '../router'
import { useStore } from '../store'
import { Button } from '../Button'
import { InstallButton } from '../Install'
import { CarPicture, Empty, Icon, Rates, type IconName } from '../ui'
import { CheckedForm, Field, mistakes, NewPassword, Sending } from '../Field'
import { goodAccount, PreviewNote, problem, SignIn, SignSwitch } from './Account'
import { status } from './Bookings'

const joining = [
  ['Your dashboard opens', 'It is only for your company, and only you can sign in to it.'],
  ['Add your cars', 'Photos, a day rate and the occasions each car is for.'],
  ['We check your company', 'We look up your CAC number, call you, and match your number plates.'],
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

const fresh = (city: typeof cities[number]): CompanyInput => ({ name: '', city: city.name, area: city.areas[0], phone: '', about: '' })

function CompanyFields({ form, set, joined, children }: { form: CompanyInput; set: (patch: Partial<CompanyInput>) => void; joined?: boolean; children?: ReactNode }) {
  const areas = cities.find((c) => c.name === form.city)!.areas
  const wrong = mistakes(readCompany, form, { ...form, name: 'Good', phone: '08030000000', about: 'Clean cars and drivers' })
  return (
    <div className="fields">
      <Field id="company-name" label="Company name" icon="office" autoComplete="organization" maxLength={60} value={form.name} onChange={(name) => set({ name })} error={wrong.name} />
      <label>City<select id="company-city" disabled={joined} value={form.city} onChange={(e) => set({ city: e.target.value, area: cities.find((c) => c.name === e.target.value)!.areas[0] })}>
        {cities.map((c) => <option key={c.name}>{c.name}</option>)}</select>{joined && <small>Your cars can only be booked here.</small>}</label>
      <label>Where you keep your cars<select id="company-area" value={form.area} onChange={(e) => set({ area: e.target.value })}>{areas.map((a) => <option key={a}>{a}</option>)}</select></label>
      <Field id="company-phone" label="Company phone number" icon="phone" type="tel" autoComplete="tel" placeholder="0803 123 4567" value={form.phone} onChange={(phone) => set({ phone })} error={wrong.phone} hint="Shown to customers after they book one of your cars." />
      {children}
      <Field id="company-about" label="About your company" icon="words" rows={2} maxLength={120} placeholder="What you are known for, in one sentence" value={form.about} onChange={(about) => set({ about })} error={wrong.about} hint={`${form.about.length}/120`} />
    </div>
  )
}

/** What we need to know to check that a company is real. */
function ProofFields({ form, set }: { form: Proof; set: (patch: Partial<Proof>) => void }) {
  const wrong = mistakes(readProof, form, goodProof)
  const field = (id: keyof Proof, label: string, icon: IconName, hint: string, placeholder?: string) => (
    <Field id={`proof-${id}`} label={label} icon={icon} hint={hint} placeholder={placeholder} maxLength={200} value={form[id]} onChange={(value) => set({ [id]: value })} error={wrong[id]} />
  )
  return (
    <div className="fields">
      {field('cac', 'CAC registration number', 'papers', 'RC for a company, BN for a business name.', 'RC1234567')}
      {field('legalName', 'Name on the CAC certificate', 'papers', 'It can be different from the name customers see.')}
      {field('address', 'Office address', 'pin', 'Where we can visit you.')}
      {field('contact', 'Who should we speak to?', 'profile', 'The full name of the owner or a manager. They need an ID when we call.')}
    </div>
  )
}

const goodProof: Proof = { cac: 'RC1234567', legalName: 'Good Cars', address: '1 Good Road', contact: 'Ada Okafor' }
const noProof: Proof = { cac: '', legalName: '', address: '', contact: '' }

/** The details of a company, for someone who is signed in. */
function CompanyForm({ start, joined, action, onDone }: { start: CompanyInput; joined?: boolean; action: string; onDone: (g: Garage) => void }) {
  const { saveCompany } = useStore()
  const [form, setForm] = useState(start)
  const { send, sending, setError, note } = useSending(async () => onDone(await saveCompany(form)))
  return (
    <CheckedForm className="company-form" onSend={send} onEdit={() => setError('')}>
      <CompanyFields form={form} set={(patch) => setForm({ ...form, ...patch })} joined={joined} />
      {note}
      <Button wide disabled={sending}>{sending ? <Sending>One moment</Sending> : action}</Button>
    </CheckedForm>
  )
}

/** Everything a company sends to join, in one form. Without `signedIn` it also makes the account. */
function Register({ form, set, onBusy, signedIn }: { form: CompanyInput; set: (patch: Partial<CompanyInput>) => void; onBusy: (busy: boolean) => void; signedIn?: boolean }) {
  const { signUp, saveCompany, saveProof } = useStore()
  const [login, setLogin] = useState({ email: '', password: '' })
  const [proof, setProof] = useState(noProof)
  const wrong = mistakes(readAccount, { ...goodAccount, ...login }, goodAccount)
  const { send, sending, setError, note } = useSending(async () => {
    onBusy(true)
    try {
      if (!signedIn) await signUp({ ...login, name: proof.contact })
      await saveCompany(form)
      await saveProof(proof)
    } finally { onBusy(false) }
  })
  return (
    <CheckedForm className="company-form" onSend={send} onEdit={() => setError('')}>
      <CompanyFields form={form} set={set}>
        {!signedIn && <>
          <Field id="account-email" label="Company email" icon="mail" type="email" autoComplete="email" placeholder="you@example.com" value={login.email} onChange={(email) => setLogin({ ...login, email })} error={wrong.email} />
          <NewPassword value={login.password} onChange={(password) => setLogin({ ...login, password })} error={wrong.password} />
        </>}
      </CompanyFields>
      <h2>Verify your company</h2>
      <p className="muted">Only the ZheeRentals team sees this. We check it before customers can see your cars.</p>
      <ProofFields form={proof} set={(patch) => setProof({ ...proof, ...patch })} />
      <p className="notice"><b>Never send your NIN, BVN or bank PIN.</b> We do not ask for them.</p>
      <PreviewNote />
      {note}
      <Button wide disabled={sending}>{sending ? <Sending>One moment</Sending> : 'Register my company'}</Button>
    </CheckedForm>
  )
}

/** Where rental companies register or sign in. */
export function Join({ start }: { start: 'in' | 'up' }) {
  const { user, company, city, signOut } = useStore()
  const [up, setUp] = useState(start === 'up')
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState(() => fresh(city))
  // While the form is being sent the account appears, and the form must stay as it is.
  const before = useRef(false)
  if (!busy) before.current = !!user
  const signedIn = before.current
  useEffect(() => { if (company && !busy) go('my-company') }, [company, busy])
  if (user === undefined || company && !busy) return null
  const tabs = <SignSwitch up={up} register="Register company" onChange={setUp} />
  return (
    <div className="wrap join">
      <div>
        <a className="back" href={installed() ? '#sign-in' : landing}><Icon name="back" />Back</a>
        <div className="panel">
          {signedIn ? (
            <>
              <h1>Add your company</h1>
              <p className="muted">You are signed in as {user?.email}. This becomes the login for your company's dashboard.</p>
              <Register signedIn form={form} set={(patch) => setForm({ ...form, ...patch })} onBusy={setBusy} />
              <div className="manage"><button onClick={() => { signOut() }}>Use a different account</button></div>
            </>
          ) : (
            <>
              {up ? <><h1>Register your company</h1>{tabs}<Register form={form} set={(patch) => setForm({ ...form, ...patch })} onBusy={setBusy} /></>
                : <SignIn only title="Company sign in" about="Open your dashboard to see your cars and bookings." above={tabs} />}
            </>
          )}
        </div>
      </div>
      <div className="beside">
        <h2>What happens next</h2>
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

  if (route === 'my-company-verify') return <Verify company={company} />
  if (route === 'my-company-new-car') return <CarForm key="new" />
  if (route.startsWith('my-company-car-')) {
    const car = cars.find((c) => `my-company-car-${c.id}` === route)
    return car ? <CarForm key={car.id} old={car} /> : <Empty icon="car" title="We could not find that car"><Button href="#my-company-cars">Your cars</Button></Empty>
  }
  const title = { 'my-company-cars': 'Your cars', 'my-company-bookings': 'Bookings', 'my-company-details': 'Company details' }[route]
  return (
    <div className="wrap">
      <div className="head"><div>{title && <p className="muted">{company.name}</p>}<h1>{title ?? company.name}</h1>{!title && <p className="muted">Company dashboard, {company.area}, {company.city}</p>}</div>
        {company.status === 'live' && cars.some((c) => !c.hidden && c.checked) && <a href={`#company-${company.id}`}>See it as a customer</a>}</div>
      {company.note && <p className="error"><b>We need something from you.</b> {company.note}</p>}
      {!company.proof.cac
        ? <div className="notice todo"><p><b>Verify your company.</b> {company.status === 'live' ? 'Tell us your CAC number and who runs the company.' : 'Customers can\'t see your cars until we have checked that your company is real.'}</p><Button href="#my-company-verify">Verify my company</Button></div>
        : company.status === 'waiting' && <p className="notice"><b>We are checking your company.</b> We will call {company.proof.contact}, so keep an ID and your car papers ready. <a href="#my-company-verify">Change what you sent</a></p>}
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
  const showing = cars.filter((c) => !c.hidden && c.checked).length
  if (!cars.length) return <FirstCar />
  return (
    <>
      <dl className="stats">
        <div><dt>Bookings coming up</dt><dd>{coming.length}</dd></div>
        <div><dt>Worth in total</dt><dd>{naira(coming.reduce((sum, b) => sum + b.total, 0))}</dd></div>
        <div><dt>Next pickup</dt><dd>{next ? `${shortDate(next.date)}, ${clock(next.time)}` : 'None yet'}</dd></div>
        <div><dt>{showing === cars.length ? 'Cars' : `Cars checked and showing, of ${cars.length}`}</dt><dd>{showing}</dd></div>
      </dl>
      <div className="actions"><Button href="#my-company-new-car"><Icon name="plus" />Add a car</Button><Button line href="#my-company-cars">Edit or delete cars</Button></div>
      <div className="head"><h2>Next bookings</h2>{bookings.length > 0 && <a href="#my-company-bookings">All bookings</a>}</div>
      {coming.length ? <div className="grid two">{coming.slice(0, 2).map((b) => <Hire key={b.number} b={b} />)}</div>
        : <div className="panel"><p>When a customer books one of your cars, it shows here with their phone number and pickup address.</p></div>}
    </>
  )
}

/** Where a company sends or changes what we check. */
function Verify({ company }: { company: OwnCompany }) {
  const { saveProof } = useStore()
  const [form, setForm] = useState<Proof>(company.proof)
  const { send, sending, setError, note } = useSending(async () => { await saveProof(form); go('my-company') })
  return (
    <div className="wrap join">
      <div>
        <a className="back" href="#my-company"><Icon name="back" />Dashboard</a>
        <CheckedForm className="panel company-form" onSend={send} onEdit={() => setError('')}>
          <h1>Verify your company</h1>
          <p className="muted">Only the ZheeRentals team sees this.</p>
          <ProofFields form={form} set={(patch) => setForm({ ...form, ...patch })} />
          {company.status === 'live' && !isPreview && <p className="notice">If you change this, your cars are hidden until we have checked it again.</p>}
          {note}
          <Button wide disabled={sending}>{sending ? <Sending>One moment</Sending> : 'Send for checking'}</Button>
        </CheckedForm>
      </div>
      <div className="beside">
        <h2>How we check</h2>
        <ol className="joining">{howWeCheck.map(([what, how]) => <li key={what}><b>{what}</b><span>{how}</span></li>)}</ol>
        <p className="notice"><b>Never send your NIN, BVN or bank PIN.</b> We do not ask for them, and we do not keep copies of your ID.</p>
      </div>
    </div>
  )
}

const howWeCheck = [
  ['Your registration', 'We look up your number in the public CAC register.'],
  ['The people', 'We call you, and the contact person shows an ID.'],
  ['The place and the cars', 'We visit, or you show us around on a video call.'],
  ['Every number plate', 'We match each car to its papers. New cars are checked too.'],
]

function Details({ company, onSaved }: { company: OwnCompany; onSaved: (g: Garage) => void }) {
  const { signOut, user } = useStore()
  const [saved, setSaved] = useState(false)
  return <div className="panel slim">{company.status === 'live' && !isPreview && <p className="muted">If you change the name or phone number, your cars are hidden until we have checked them again.</p>}<CompanyForm start={company} joined action="Save details" onDone={(g) => { onSaved(g); setSaved(true) }} />{saved && <p className="fine" role="status">Details saved.</p>}
    <div className="manage"><p className="muted">Signed in as {user?.email}</p><a href="#my-company-verify">Verification</a><a href="#account-settings">Change password</a><InstallButton /><button onClick={() => { signOut().then(leave) }}>Sign out</button></div></div>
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
            {(c.hidden || !c.checked) && <span className="badge">{c.hidden ? 'Hidden' : 'Being checked'}</span>}
            <div className="body">
              <h3>{c.name}</h3>
              <p className="facts"><Icon name="seats" />{c.seats} seats, {c.plate || 'add the number plate'}</p>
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

interface CarFields { name: string; body: BodyType | ''; seats: string; dayRate: string; plate: string; blurb: string; features: string; occasions: OccasionId[]; photos: string[] }

function CarForm({ old }: { old?: OwnCar }) {
  const { saveCar } = useStore()
  const [form, setForm] = useState<CarFields>(old
    ? { ...old, seats: String(old.seats), dayRate: String(old.dayRate), features: old.features.join('\n'), photos: old.photos.map((p) => p.src) }
    : { name: '', body: '', seats: '', dayRate: '', plate: '', blurb: '', features: '', occasions: [], photos: [] })
  const set = (patch: Partial<CarFields>) => setForm((f) => ({ ...f, ...patch }))
  const [typing, setTyping] = useState(false) // commas only appear afterwards, so the cursor never jumps
  const rate = Number(form.dayRate.replace(/\D/g, ''))
  const { send, sending, setError, note } = useSending(async () => {
    const { name, body, blurb, occasions, photos, plate } = form
    await saveCar({ plate, name, body, blurb, occasions, photos, seats: Number(form.seats), dayRate: rate, features: form.features.split('\n') } as CarInput, old?.id)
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
            <label className="full">Number plate<input id="car-plate" maxLength={12} autoCapitalize="characters" placeholder="KJA-123AB" value={form.plate} onChange={(e) => set({ plate: e.target.value })} /><small>We check it against the car's papers. Customers only see it after they book.</small></label>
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
  const { user, owner, loadApplicants, review, checkCar } = useStore()
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [list, setList] = useState<Applicant[]>()
  const [error, setError] = useState('')
  const load = () => loadApplicants().then(setList, (e) => setError(problem(e)))
  useEffect(() => { if (owner) load() }, [owner])
  if (!user) return null
  if (!owner) return <Empty icon="profile" title="This page is for the site owner"><p>{isPreview ? 'Companies in this preview go live by themselves.' : 'Sign in with the owner\'s account to approve companies.'}</p><Button href="#home">Home</Button></Empty>
  const act = (work: Promise<void>) => { setError(''); work.then(load, (e) => { setError(problem(e)); load(); scrollTo(0, 0) }) }
  const row = ({ company, email, cars, checks: done, warnings }: Applicant): ReactNode => {
    const { proof } = company, sent = !!proof.cac, note = notes[company.id] ?? company.note
    const links: Partial<Record<CheckId, ReactNode>> = {
      cac: <a href="https://search.cac.gov.ng" target="_blank" rel="noreferrer">Open the CAC register</a>,
      phone: <a href={`tel:${company.phone.replace(/[^+\d]/g, '')}`}>Call {company.phone}</a>,
    }
    return (
      <article className="summary applicant" key={company.id}>
        <div><h2>{company.name}</h2><span className="muted">{company.status === 'waiting' && !sent ? 'Has not sent its details yet' : states[company.status]}</span></div>
        <p>{company.about}</p>
        {warnings.length > 0 && <div className="error"><b>Possible copycat</b><ul>{warnings.map((w) => <li key={w}>{w}.</li>)}</ul></div>}
        <dl>
          {sent && <><div><dt>CAC number</dt><dd>{proof.cac}</dd></div><div><dt>Registered name</dt><dd>{proof.legalName}</dd></div>
            <div><dt>Office</dt><dd>{proof.address}, {company.city}</dd></div><div><dt>Contact person</dt><dd>{proof.contact}</dd></div></>}
          <div><dt>Phone</dt><dd>{company.phone}</dd></div><div><dt>Email</dt><dd><a href={`mailto:${email}`}>{email}</a></dd></div>
        </dl>
        {sent && <fieldset><legend>Your checks</legend><div className="checks">
          {checks.map((c) => <label key={c.id}><input type="checkbox" checked={done.includes(c.id)}
            onChange={() => act(review(company, { checks: done.includes(c.id) ? done.filter((x) => x !== c.id) : [...done, c.id] }))} /><span>{c.name}{links[c.id]}</span></label>)}
        </div></fieldset>}
        <fieldset><legend>Cars</legend>
          {cars.length ? <ul className="plates">{cars.map((c) => <li key={c.id}><CarPicture car={c} /><b>{c.name}</b><span>{c.plate || 'No number plate yet'}, {naira(c.dayRate)} a day{c.hidden && ', hidden'}</span>
            <label><input type="checkbox" disabled={!c.plate} checked={c.checked} onChange={() => act(checkCar(c, !c.checked))} /><span>Plate matches the car and its papers</span></label></li>)}</ul> : <p className="muted">No cars yet.</p>}
        </fieldset>
        <label>Ask the company for something<textarea rows={2} maxLength={300} placeholder="They see this on their dashboard" value={note} onChange={(e) => setNotes({ ...notes, [company.id]: e.target.value })} /></label>
        <div className="actions">
          {note !== company.note && <Button line onClick={() => act(review(company, { note }))}>Save message</Button>}
          {company.status === 'live'
            ? <Button line onClick={() => act(review(company, { status: 'paused' }))}>Take off the site</Button>
            : <Button disabled={!sent || !allChecked(done)} onClick={() => act(review(company, { status: 'live', note: '' }))}>Approve {company.name}</Button>}
        </div>
        {company.status !== 'live' && !allChecked(done) && sent && <p className="muted">Tick all four checks to approve it.</p>}
      </article>
    )
  }
  return (
    <div className="wrap">
      <a className="back" href="#profile"><Icon name="back" />Profile</a>
      <h1>Companies that joined</h1>
      <p className="lead">Do the checks yourself for each company. If you can, find its phone number somewhere else, such as its shop sign or website, and call that one. Don't keep copies of anyone's ID.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {list && !list.length && <p>No company has joined yet.</p>}
      {list && [...list].sort((a, b) => Number(b.company.status === 'waiting') - Number(a.company.status === 'waiting')).map(row)}
    </div>
  )
}
