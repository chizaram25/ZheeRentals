import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { CarInput, CompanyInput, OwnCar, Proof } from '../shared/company.ts'
import { readDraft, validPhone, type Booking, type BookingInput, type Draft, type User } from '../shared/booking.ts'
import { firstDate, lastDate } from '../shared/dates.ts'
import { api, ApiError, nobody, type Profile } from './api/index.ts'
import { quote } from '../shared/pricing.ts'
import { cities, cityOf, companyOf, findCar, findOccasion, showCatalog } from './data'

export const bookingSteps = [
  { route: 'book-package', name: 'Occasion' },
  { route: 'book-date', name: 'Date' },
  { route: 'book-extras', name: 'Extras' },
  { route: 'book-details', name: 'Details' },
  { route: 'book-checkout', name: 'Checkout' },
]

export const dateOk = (date: string) => date >= firstDate() && date <= lastDate()
export const detailsDone = (d: Draft) => d.name.trim().length > 1 && validPhone(d.phone) && d.address.trim().length > 2

/** The earlier page a visitor still has to finish before `route`, or null if they may stay. */
export function missingStep(d: Draft, route: string): string | null {
  const at = bookingSteps.findIndex((s) => s.route === route)
  const car = findCar(d.carId)
  if (!car) return 'cars'
  if (at > 0 && !(d.occasion && car.occasions.includes(d.occasion))) return 'book-package'
  if (at > 1 && !dateOk(d.date)) return 'book-date'
  if (at > 3 && !detailsDone(d)) return 'book-details'
  return null
}

/** Picks a saved booking up again. A car that has gone, or is in another city by now, is left out. */
function resume({ user, draft: saved }: Profile): Draft {
  const draft = readDraft({ ...saved }), car = findCar(draft.carId)
  if (!car || companyOf(car).city !== cityOf(draft.area).name) draft.carId = null
  return { ...draft, name: draft.name || (user?.name ?? '') }
}

function useStoreValue() {
  const [draft, setDraft] = useState(() => readDraft({}))
  /** undefined while we are still finding out who is signed in. */
  const [profile, setProfile] = useState<Profile>()
  const [confirmed, setConfirmed] = useState<Booking | null>(null)
  /** False until the companies, cars and prices have arrived. */
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [, redraw] = useState(0)
  const user: User | null | undefined = profile?.user
  const favourites = profile?.favourites ?? []

  /** Fetches the companies and cars again, after something about them has changed. */
  const refresh = () => api.catalog().then((c) => { showCatalog(c); redraw((n) => n + 1) }, () => { /* keep showing the last ones */ })

  async function start() {
    setFailed(false)
    try {
      const [all, who] = await Promise.all([api.catalog(), api.me()])
      showCatalog(all)
      enter(who)
      setReady(true)
    } catch { setFailed(true) }
  }
  useEffect(() => {
    start()
    try { localStorage.removeItem('zheerentals-v1') } catch { /* older versions kept the draft here */ }
  }, [])

  // Saves the draft to the account shortly after each change, one save at a time.
  const kept = useRef(draft), saving = useRef(Promise.resolve())
  useEffect(() => {
    if (!user || kept.current === draft) return
    const save = () => {
      if (kept.current === draft) return
      kept.current = draft
      saving.current = saving.current.then(() => api.saveDraft(draft)).catch(() => { /* the next change tries again */ })
    }
    const timer = setTimeout(save, 600)
    addEventListener('pagehide', save)
    return () => { clearTimeout(timer); removeEventListener('pagehide', save) }
  }, [draft, user])

  const update = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }))

  /** Another city means another address and another car, so the old ones go. */
  const moveTo = (name: string): Partial<Draft> =>
    cityOf(draft.area).name === name ? {} : { area: cities.find((c) => c.name === name)!.areas[0], address: '', carId: null }
  const setCity = (name: string) => update(moveTo(name))
  /** A car only serves its own company's city, so choosing one also settles the city. */
  const chooseCar = (id: string, more: Partial<Draft> = {}) => update({ ...moveTo(companyOf(findCar(id)!).city), ...more, carId: id })

  /** Shows an account, with the booking it had started. */
  function enter(next: Profile) {
    setProfile(next)
    setDraft(kept.current = resume(next))
  }

  /** Forgets the account when the server says the visit has expired. */
  async function guarded<T>(work: Promise<T>) {
    try {
      return await work
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setProfile(nobody)
      throw e
    }
  }

  function forget() {
    setProfile(nobody)
    setConfirmed(null)
    setDraft(readDraft({}))
  }

  return {
    ready, failed, start, refresh, company: profile?.company ?? null, owner: profile?.owner ?? false,
    draft, update, setCity, chooseCar, city: cityOf(draft.area), user, favourites, confirmed,
    signUp: async (input: Parameters<typeof api.signUp>[0]) => enter(await api.signUp(input)),
    signIn: async (input: Parameters<typeof api.signIn>[0]) => enter(await api.signIn(input)),
    signOut: async () => {
      await api.signOut()
      forget()
    },
    rename: async (name: string) => setProfile(await guarded(api.rename(name))),
    changePassword: (current: string, next: string) => guarded(api.changePassword(current, next)),
    deleteAccount: async (password: string) => {
      await guarded(api.deleteAccount(password))
      forget()
    },
    toggleFavourite: (id: string) => {
      const on = !favourites.includes(id)
      const flip = (list: string[], add: boolean) => (add ? [...list, id] : list.filter((f) => f !== id))
      const show = (add: boolean) => setProfile((p) => p && { ...p, favourites: flip(p.favourites, add) })
      show(on)
      guarded(api.setFavourite(id, on)).catch(() => show(!on))
    },
    confirm: async () => {
      const input = draft as BookingInput
      const seen = quote(findCar(input.carId)!, findOccasion(input.occasion)!, input.duration, input.extras).total
      try {
        setConfirmed(await guarded(api.book({ ...input, seen })))
      } catch (e) {
        await refresh() // the car or its price may have changed
        throw e
      }
      // Keep contact details for the next booking, clear the rest.
      const { name, phone, area, address } = draft
      setDraft(readDraft({ name, phone, area, address }))
    },
    loadBookings: () => guarded(api.bookings()),
    cancel: (number: string) => guarded(api.cancel(number)),
    // For rental companies. Each change also updates what customers see.
    loadGarage: () => guarded(api.garage()),
    saveCompany: async (input: CompanyInput) => {
      const garage = await guarded(api.saveCompany(input))
      setProfile((p) => p && { ...p, company: garage.company!.name })
      await refresh()
      return garage
    },
    saveCar: async (input: CarInput, id?: string) => { await guarded(api.saveCar(input, id)); await refresh() },
    hideCar: async (id: string, hidden: boolean) => { await guarded(api.hideCar(id, hidden)); await refresh() },
    deleteCar: async (id: string) => { await guarded(api.deleteCar(id)); await refresh() },
    loadApplicants: () => guarded(api.applicants()),
    saveProof: (input: Proof) => guarded(api.saveProof(input)),
    review: async (...change: Parameters<typeof api.review>) => { await guarded(api.review(...change)); await refresh() },
    checkCar: async (car: OwnCar, checked: boolean) => { await guarded(api.checkCar(car, checked)); await refresh() },
  }
}

const Store = createContext<ReturnType<typeof useStoreValue> | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  return <Store.Provider value={useStoreValue()}>{children}</Store.Provider>
}

export function useStore() {
  const store = useContext(Store)
  if (!store) throw new Error('useStore needs StoreProvider')
  return store
}

/** Ids of cars already booked at the chosen date and time. Empty until a date is chosen. */
export function useBusy() {
  const { date, time, duration } = useStore().draft
  const [busy, setBusy] = useState<string[]>([])
  useEffect(() => {
    let live = true
    setBusy([])
    if (dateOk(date)) api.busy({ date, time, duration }).then((ids) => { if (live) setBusy(ids) }, () => {})
    return () => { live = false }
  }, [date, time, duration])
  return busy
}
