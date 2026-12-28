import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { addDays, fromKey, shortDate, toKey } from '../shared/dates.ts'
import { Icon } from './ui'

interface Props { id: string; label: string; value: string; min: string; max: string; onChange: (key: string) => void }

const weekdays = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
const clamp = (key: string, min: string, max: string) => (key < min ? min : key > max ? max : key)

/** A date field with a calendar that opens on click. Arrow keys move, Enter picks, Escape closes. */
export function DateField({ id, label, value, min, max, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const [cursor, setCursor] = useState(min)
  const box = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)

  function toggle() {
    if (!open) setCursor(clamp(value || min, min, max))
    setOpen(!open)
  }
  function close() {
    setOpen(false)
    trigger.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    panel.current?.scrollIntoView({ block: 'nearest' })
    const outside = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  // Follow the cursor when it moves by keyboard or when the calendar opens.
  const moveFocus = useRef(false)
  useEffect(() => {
    if (open && moveFocus.current) panel.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus()
    moveFocus.current = false
  }, [open, cursor])

  function keys(e: KeyboardEvent) {
    if (e.key === 'Escape') return close()
    const step = steps[e.key]
    if (!step || !(e.target as HTMLElement).dataset.day) return
    e.preventDefault()
    moveFocus.current = true
    setCursor(clamp(toKey(addDays(fromKey(cursor), step)), min, max))
  }

  const at = fromKey(cursor)
  const first = new Date(at.getFullYear(), at.getMonth(), 1)
  const count = new Date(at.getFullYear(), at.getMonth() + 1, 0).getDate()
  const days = Array.from({ length: count }, (_, i) => toKey(addDays(first, i)))
  const turn = (n: number) => setCursor(clamp(toKey(new Date(at.getFullYear(), at.getMonth() + n, 1)), min, max))

  return (
    <div className="field" ref={box} onKeyDown={keys}>
      <label htmlFor={id}>{label}</label>
      <button type="button" id={id} ref={trigger} className="date" aria-haspopup="dialog" aria-expanded={open}
        aria-label={`${label}: ${value ? shortDate(value) : 'choose a date'}`} onClick={() => { moveFocus.current = !open; toggle() }}>
        <span>{value ? shortDate(value).replace(/^\w+, /, '') : 'Pick a date'}</span><Icon name="bookings" />
      </button>
      {open && (
        <div className="calendar" role="dialog" aria-label="Choose a date" ref={panel}>
          <div className="month">
            <button type="button" aria-label="Previous month" disabled={days[0] <= min} onClick={() => turn(-1)}><Icon name="back" /></button>
            <b aria-live="polite">{first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</b>
            <button type="button" aria-label="Next month" disabled={days[count - 1] >= max} onClick={() => turn(1)}><Icon name="next" /></button>
          </div>
          <div className="days">
            {weekdays.map((d) => <small key={d} aria-hidden="true">{d}</small>)}
            {days.map((key, i) => (
              <button type="button" key={key} data-day={key} disabled={key < min || key > max} tabIndex={key === cursor ? 0 : -1}
                aria-pressed={key === value} aria-label={shortDate(key)} style={i ? undefined : { gridColumnStart: ((first.getDay() + 6) % 7) + 1 }}
                onClick={() => { onChange(key); close() }}>{i + 1}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
