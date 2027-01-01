import { useEffect, type ReactNode } from 'react'
import { DRIVE_MINUTES } from '../../shared/tracking.ts'
import { cars, cities, companies, companyOf } from '../data'
import hire from '../../samples/photos/ghost-alley.jpg'
import list from '../../samples/photos/land-cruiser-black.jpg'
import { go, inApp, installed, landing } from '../router'
import { useStore } from '../store'
import { Button } from '../Button'
import { Icon } from '../ui'
import { SignIn } from './Account'

const forCustomers = [
  ['Pick your city', 'See the rental companies there and the cars each one has.'],
  ['Choose a car', 'See the full price for 3, 6 or 12 hours, or a full day.'],
  ['Book your driver', 'The car comes to your address, and nobody else can book it for that time.'],
  ['Follow it on the map', `Watch the car for the last ${DRIVE_MINUTES} minutes, with the minutes left.`],
]
const forCompanies = [
  ['Register your company', 'Your name, your city and a phone number.'],
  ['Upload your cars', 'Add photos and set your own price for each one.'],
  ['Get approved', 'We check your company, then customers can see your cars.'],
  ['Manage your bookings', 'See who booked, when, and where to pick them up.'],
]

const Door = ({ image, to, title, children, button }: { image: string; to: string; title: string; children: ReactNode; button: string }) => (
  <section className="door">
    <img src={image} alt="" />
    <div><h2>{title}</h2><p>{children}</p><Button href={to}>{button}<Icon name="next" /></Button></div>
  </section>
)

const Steps = ({ title, list }: { title: string; list: string[][] }) => (
  <div><h2>{title}</h2><ol className="joining">{list.map(([what, how]) => <li key={what}><b>{what}</b><span>{how}</span></li>)}</ol></div>
)

/** The front door: customers go one way, rental companies the other. */
export function Landing() {
  const { user, company } = useStore()
  const customer = inApp(user ? 'home' : 'sign-in'), owner = inApp(company ? 'my-company' : 'join')
  return (
    <>
      <div className="wrap landing">
        <div className="landing-head">
          <h1>Hire a car with a driver, from companies near you</h1>
          <p>ZheeRentals connects customers with car rental companies in Lagos, Abuja and <span className="keep">Port Harcourt</span>.</p>
        </div>
        <div className="doors">
          <Door image={hire} to={customer} title="Book a car and driver" button="Looking for a car to hire?">For weddings, graduations, work or a day out. Choose the car, and it comes to you.</Door>
          <Door image={list} to={owner} title="List your cars" button="Are you a car rental company?">Upload your cars, set your prices and manage every booking from your own dashboard.</Door>
        </div>
      </div>
      <section className="band">
        <div className="wrap ways">
          <Steps title="How hiring works" list={forCustomers} />
          <Steps title="How listing works" list={forCompanies} />
        </div>
      </section>
      {cars.length > 0 && <section className="wrap places">
        <h2>Where you can book</h2>
        <div>
          {cities.map((c) => {
            const here = cars.filter((x) => companyOf(x).city === c.name), best = [...here].sort((a, b) => b.dayRate - a.dayRate)[0]
            return best && (
              <figure key={c.name}>
                <img loading="lazy" src={best.photos[0].src} alt={best.photos[0].alt} />
                <figcaption><b>{c.name}</b><span>{companies.filter((x) => x.city === c.name).length} companies, {here.length} cars</span></figcaption>
              </figure>
            )
          })}
        </div>
      </section>}
    </>
  )
}

/** Customers sign up or sign in here. Any customer page shows it first to someone who is signed out. */
export function CustomerSignIn({ then }: { then?: string }) {
  const { user } = useStore()
  useEffect(() => { if (user && then) go(then) }, [user, then])
  if (user !== null) return null
  return (
    <div className="narrow">
      {!installed() && <a className="back" href={landing}><Icon name="back" />Back</a>}
      <SignIn start="up" />
      <p className="muted">Do you run a car rental company? <a href="#join">Register it here</a>.</p>
    </div>
  )
}
