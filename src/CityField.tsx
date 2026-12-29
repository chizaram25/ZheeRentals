import { cities } from './data'
import { useStore } from './store'

/** The city the visitor wants a car in. The whole site follows it. */
export function CityField({ id, className }: { id: string; className?: string }) {
  const { city, setCity } = useStore()
  return (
    <label className={className}>City
      <select id={id} value={city.name} onChange={(e) => setCity(e.target.value)}>
        {cities.map((c) => <option key={c.name}>{c.name}</option>)}
      </select>
    </label>
  )
}
