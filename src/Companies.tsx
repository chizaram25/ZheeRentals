import { useEffect, useRef, useState } from 'react'
import { naira } from '../shared/pricing.ts'
import { cars, carsOf, cities, companies, type Car, type Company } from './data'
import { useStore } from './store'
import { CarCard, Icon } from './ui'

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** Lagos, Abuja or Port Harcourt. Choosing one shows the rental companies there. */
export function CityTabs({ onPick }: { onPick?: () => void }) {
  const { city, setCity } = useStore()
  return (
    <div className="cities" role="group" aria-label="City">
      {cities.map((c) => {
        const here = companies.filter((x) => x.city === c.name)
        return (
          <button type="button" key={c.name} aria-pressed={c.name === city.name} onClick={() => { setCity(c.name); onPick?.() }}>
            <b>{c.name}</b><span>{count(here.length, 'company', 'companies')}</span>
          </button>
        )
      })}
    </div>
  )
}

/** One rental company. Its cars drop down when it is chosen. */
function CompanyRow({ company, list, busy, start }: { company: Company; list: Car[]; busy: string[]; start: boolean }) {
  const [open, setOpen] = useState(start)
  const row = useRef<HTMLElement>(null)
  useEffect(() => { if (start) row.current?.scrollIntoView({ block: 'start' }) }, [start])
  const free = list.filter((c) => !busy.includes(c.id))
  return (
    <article className="company" ref={row}>
      <h3>
        <button type="button" aria-expanded={open} aria-controls={`cars-of-${company.id}`} onClick={() => setOpen(!open)}>
          <span className="who"><b>{company.name}{company.checked && <em><Icon name="check" />Checked</em>}</b><span>{company.about}</span></span>
          <span className="peek" aria-hidden="true">{list.slice(0, 3).map((c) => <img key={c.id} loading="lazy" src={c.photos[0].src} alt="" />)}</span>
          <span className="offer"><b>{count(list.length, 'car', 'cars')}</b>
            <span>{busy.length > 0 && free.length < list.length ? `${free.length} free on your date` : `From ${naira(Math.min(...list.map((c) => c.dayRate)))} a day`}</span></span>
          <Icon name="next" />
        </button>
      </h3>
      <div id={`cars-of-${company.id}`} hidden={!open}>
        {open && <div className="grid">{list.map((c) => <CarCard key={c.id} car={c} booked={busy.includes(c.id)} />)}</div>}
      </div>
    </article>
  )
}

/** The rental companies in the chosen city that have a car matching `fits`. */
export function CompanyList({ fits = () => true, busy = [], open, sort }: { fits?: (car: Car) => boolean; busy?: string[]; open?: string; sort?: (a: Car, b: Car) => number }) {
  const { city } = useStore()
  const rows = companies.filter((c) => c.city === city.name).map((company) => {
    const list = carsOf(cars, company).filter(fits)
    return { company, list: sort ? list.sort(sort) : list }
  }).filter((r) => r.list.length)
  if (!rows.length) return null
  return <div className="companies">{rows.map((r) => <CompanyRow key={r.company.id} {...r} busy={busy} start={r.company.id === open} />)}</div>
}
