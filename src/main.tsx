import { useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/red-hat-display'
import '@fontsource-variable/red-hat-text'
import './style.css'
import { cities, companies, findCar, occasions } from './data'
import { revealOnScroll } from './reveal'
import { forward, go, installed, landing, onLanding, useRoute } from './router'
import { InstallButton, setUpApp, useOnline } from './Install'
import { StoreProvider, useStore } from './store'
import { Button } from './Button'
import { Empty, Icon, Logo, type IconName } from './ui'
import { CarDetails, Cars, Favourites } from './pages/Browse'
import { Home } from './pages/Home'
import { BookStep } from './pages/Book'
import { BookingPage, Bookings, Confirmed } from './pages/Bookings'
import { Profile, Settings } from './pages/Account'
import { Help, Offers } from './pages/More'
import { CustomerSignIn, Landing } from './pages/Landing'
import { Approve, Join, MyCompany } from './pages/MyCompany'

const menu: { route: string; name: string; icon: IconName }[] = [
  { route: 'home', name: 'Home', icon: 'home' },
  { route: 'bookings', name: 'Bookings', icon: 'bookings' },
  { route: 'favourites', name: 'Favourites', icon: 'heart' },
  { route: 'profile', name: 'Profile', icon: 'profile' },
]

/** What the menu becomes inside a rental company's dashboard. */
const companyMenu: typeof menu = [
  { route: 'my-company', name: 'Dashboard', icon: 'home' },
  { route: 'my-company-cars', name: 'Cars', icon: 'car' },
  { route: 'my-company-bookings', name: 'Bookings', icon: 'bookings' },
  { route: 'my-company-details', name: 'Details', icon: 'settings' },
]

/** The menu item to light up for a page. */
const current = (route: string) => (route.startsWith('booking-') ? 'bookings' : /^(account-settings|companies-waiting)/.test(route) ? 'profile' : /^my-company-(new-car|car-)/.test(route) ? 'my-company-cars' : route === 'my-company-verify' ? 'my-company' : route)

function Page({ route }: { route: string }) {
  const { ready, failed, start, user, company: own } = useStore()
  const online = useOnline()
  // Try again by itself once the connection is back.
  useEffect(() => { if (failed && online) start() }, [online])
  // Just opened: people who run a company start at its dashboard, everyone else at Home.
  const opened = route === '' && !!user
  useEffect(() => { if (opened) go(own ? 'my-company' : 'home') }, [opened, own])
  if (route === 'welcome') return <Landing />
  if (failed) return <Empty icon="car" title={online ? 'We could not load ZheeRentals' : 'You are offline'}><p>{online ? 'Check your connection and try again.' : 'Cars, prices and bookings need the internet. This page opens by itself when you are back online.'}</p><Button onClick={start}>Try again</Button></Empty>
  if (!ready) return <p className="wrap muted" role="status">Loading…</p>
  if (opened) return null
  switch (route) {
    case 'join': return <Join key="up" start="up" />
    case 'join-sign-in': return <Join key="in" start="in" />
    case 'sign-in': return <CustomerSignIn then="home" />
  }
  if (route.startsWith('my-company')) return <MyCompany route={route} />
  // Everything else is for customers, who sign in first and then carry on to the page they asked for.
  if (!user) return <CustomerSignIn />
  const car = findCar(route.replace(/^car-/, ''))
  if (route.startsWith('car-') && car) return <CarDetails key={car.id} car={car} />
  const company = companies.find((c) => `company-${c.id}` === route)
  if (company) return <Cars key={route} occasion={null} company={company} />
  if (route === 'cars' || route.startsWith('cars-'))
    return <Cars occasion={occasions.find((o) => `cars-${o.id}` === route)?.id ?? null} />
  if (route.startsWith('book-')) return <BookStep key={route} route={route} />
  if (/^booking-ZR\d+$/.test(route)) return <BookingPage key={route} number={route.slice(8)} />
  switch (route) {
    case 'booking-confirmed': return <Confirmed />
    case 'bookings': return <Bookings />
    case 'favourites': return <Favourites />
    case 'profile': return <Profile />
    case 'account-settings': return <Settings />
    case 'companies-waiting': return <Approve />
    case 'offers': return <Offers />
    case 'help': return <Help />
    default: return <Home />
  }
}

function App() {
  const route = useRoute()
  const { company, user, ready } = useStore()
  const online = useOnline()
  const inside = route.startsWith('my-company') && (!!company || user === undefined)
  // The way in: the start page and the sign-up pages have no menu, so there is only one thing to do.
  const entrance = /^(welcome|join|sign-in)/.test(route) || user === null
  const main = useRef<HTMLElement>(null)
  // Signing in or out swaps the page without changing its address, so start the new one at the top.
  const out = user === null
  useEffect(() => (out ? () => scrollTo(0, 0) : undefined), [out])
  useEffect(() => revealOnScroll(main.current!), [])
  return (
    <>
      <header className="glass">
        <a href={entrance ? (installed() ? '#sign-in' : landing) : inside ? '#my-company' : '#home'} aria-label={entrance ? (installed() ? 'ZheeRentals' : 'ZheeRentals start page') : inside ? 'Dashboard' : 'ZheeRentals home'}><Logo /></a>
        {!entrance && <nav className="browse" aria-label="Browse">
          {!inside && [['cars', 'Rental companies'], ['offers', 'Offers'], ['help', 'Help']].map(([to, name]) => <a key={to} href={`#${to}`} aria-current={route.split('-')[0].replace('company', 'cars') === to ? 'page' : undefined}>{name}</a>)}
          {inside && <a className="swap" href="#home">Customer site</a>}
        </nav>}
        {!inside && <InstallButton />}
      </header>
      {!online && ready && !onLanding && <p className="offline" role="status">You are offline. Prices and bookings need the internet.</p>}
      {!entrance && <nav className="main-menu glass" aria-label="Main">
        {(inside ? companyMenu : menu).map((m) => <a key={m.route} href={`#${m.route}`} aria-current={current(route) === m.route ? 'page' : undefined}><Icon name={m.icon} />{m.name}</a>)}
      </nav>}
      <main ref={main}><Page route={route} /></main>
      <footer className={entrance || !ready ? 'short' : undefined}>
        <div><Logo /><p>Book cars with a driver from rental companies in Lagos, Abuja and Port Harcourt.</p></div>
        {!entrance && ready && <>
        <nav aria-label="Rental companies"><b>Rental companies</b>{companies.slice(0, 7).map((c) => <a key={c.id} href={`#company-${c.id}`}>{c.name}</a>)}</nav>
        <nav aria-label="Occasions"><b>Occasions</b>{occasions.map((o) => <a key={o.id} href={`#cars-${o.id}`}>{o.name}</a>)}<a href="#offers">Offers</a></nav>
        <nav aria-label="Your account"><b>Your account</b><a href="#bookings">Bookings</a><a href="#favourites">Favourites</a><a href="#profile">Profile</a><a href="#help">Help</a></nav>
        <div><b>Cities</b>{cities.map((c) => <span key={c.name}>{c.name}</span>)}</div>
        </>}
        <p className="small">A portfolio project. It opens with sample companies and cars, and payment is a demo.</p>
      </footer>
    </>
  )
}

setUpApp()
// An old link, such as /#home, goes to its new address instead.
if (!forward()) createRoot(document.getElementById('root')!).render(<StoreProvider><App /></StoreProvider>)
