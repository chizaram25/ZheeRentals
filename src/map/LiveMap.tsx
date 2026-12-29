import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { cityOf } from '../data'

const RED = '#c1121f', INK = '#1f1715'
const CAR = `<svg viewBox="0 0 24 44"><rect x="1" y="1" width="22" height="42" rx="8" fill="${RED}" stroke="#fff" stroke-width="2"/><path d="M5 14q7-4 14 0l-1.500 6h-11zM6.500 32h11l1 5q-6.500 2-13 0z" fill="#fff"/></svg>`

type Point = [number, number]
/** Roads from every pickup area of a city to every other: roads[from][to]. */
type Roads = Record<string, Record<string, Point[]>>
const roadsOf: Record<string, () => Promise<{ default: unknown }>> = {
  'Lagos': () => import('./areas/lagos.json'),
  'Abuja': () => import('./areas/abuja.json'),
  'Port Harcourt': () => import('./areas/port-harcourt.json'),
}

/** Space around the route, for the labels and the button. */
const ROOM: L.FitBoundsOptions = { paddingTopLeft: [72, 96], paddingBottomRight: [72, 56], animate: false }

/** A road, with how far along it each bend is. */
function measure(points: Point[]) {
  const at = [0]
  for (let i = 1; i < points.length; i++) at.push(at[i - 1] + L.latLng(points[i - 1]).distanceTo(points[i]))
  return { points, at, length: at.at(-1)! }
}

/** The spot a share of the way along the road, and which way the car faces there. */
function spot({ points, at, length }: ReturnType<typeof measure>, share: number) {
  const gone = share * length
  const i = Math.max(1, at.findIndex((d) => d >= gone))
  const [a, b] = [points[i - 1], points[i]]
  const f = at[i] > at[i - 1] ? Math.min(1, (gone - at[i - 1]) / (at[i] - at[i - 1])) : 0
  const here: Point = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
  const heading = Math.atan2((b[1] - a[1]) * Math.cos(a[0] * Math.PI / 180), b[0] - a[0]) * 180 / Math.PI
  return { here, heading, behind: [...points.slice(0, i), here] }
}

const place = (kind: string) => L.divIcon({ className: `map-place ${kind}`, iconSize: [16, 16] })

/** A street map with the car driving from the company to the pickup area. */
export default function LiveMap({ from, company, area, travelled, moving }: { from: string; company: string; area: string; travelled: number; moving: boolean }) {
  const [roads, setRoads] = useState<Record<string, Point[]>>()
  useEffect(() => { roadsOf[cityOf(area).name]().then((m) => setRoads((m.default as Roads)[from]), () => {}) }, [from, area])
  const box = useRef<HTMLDivElement>(null)
  const drawn = useRef<{ map: L.Map; car: L.Marker; behind: L.Polyline; road: ReturnType<typeof measure> }>(null)
  const [follow, setFollow] = useState(false)
  const following = useRef(false) // for the map's own events

  useEffect(() => {
    if (!roads) return
    const road = measure(roads[area])
    const touch = matchMedia('(pointer: coarse)').matches
    // One finger, or the wheel, keeps scrolling the page. Two fingers or the buttons move the map.
    const map = L.map(box.current!, { scrollWheelZoom: false, dragging: !touch, zoomSnap: .25, zoomControl: false })
    L.control.zoom({ position: 'bottomleft' }).addTo(map)
    map.attributionControl.setPrefix(false)
    // Under the street map: the main roads we use, so the trip still makes sense if the street map can't load.
    const plain = L.polyline(Object.values(roads), { color: '#fffefa', weight: 6, interactive: false }).addTo(map)
    const streets = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map)
    streets.once('tileload', () => plain.remove())
    L.polyline(road.points, { color: '#fff', weight: 10, opacity: .9 }).addTo(map)
    L.polyline(road.points, { color: RED, weight: 5 }).addTo(map)
    const behind = L.polyline([], { color: INK, weight: 5 }).addTo(map)
    const names = { permanent: true, className: 'map-name' }
    L.marker(road.points[0], { icon: place('from'), keyboard: false }).bindTooltip(company, { ...names, direction: 'top', offset: [0, -12] }).addTo(map)
    L.marker(road.points.at(-1)!, { icon: place('to'), keyboard: false }).bindTooltip(`Pickup in ${area}`, { ...names, direction: 'bottom', offset: [0, 12] }).addTo(map)
    map.createPane('car').style.zIndex = '660' // above the labels
    const car = L.marker(road.points[0], { pane: 'car', icon: L.divIcon({ className: 'map-car', html: CAR, iconSize: [22, 40] }), keyboard: false }).addTo(map)
    const fit = () => map.fitBounds(L.latLngBounds(road.points), ROOM)
    fit()
    map.on('resize', () => { if (!following.current) fit() })
    drawn.current = { map, car, behind, road }
    return () => { drawn.current = null; map.remove() }
  }, [roads, area])

  useEffect(() => {
    const d = drawn.current
    if (!d) return
    const { here, heading, behind } = spot(d.road, travelled)
    d.car.setLatLng(here)
    const svg = d.car.getElement()?.querySelector('svg')
    if (svg) svg.style.transform = `rotate(${heading}deg)`
    d.behind.setLatLngs(behind)
    if (follow) d.map.panTo(here, { animate: false })
  }, [travelled, follow, roads, area])

  const toggle = () => {
    const d = drawn.current
    if (!d) return
    if (follow) d.map.fitBounds(L.latLngBounds(d.road.points), ROOM)
    else d.map.setView(d.car.getLatLng(), 15, { animate: false })
    following.current = !follow
    setFollow(!follow)
  }
  return (
    <div className="map">
      <div ref={box} role="img" aria-label={`Map of ${cityOf(area).name} with the road from ${company} to ${area}${moving ? ', with your car on it' : ''}`} />
      <button type="button" className="follow" aria-pressed={follow} onClick={toggle}>{follow ? 'Show whole route' : 'Zoom to the car'}</button>
    </div>
  )
}
