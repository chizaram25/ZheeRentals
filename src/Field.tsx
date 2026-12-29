// Form fields after OneKit UI's sign-in and sign-up forms (MIT, see CREDITS.md), without its libraries.
import { createContext, useContext, useState, type FormEvent, type HTMLAttributes, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { Icon, type IconName } from './ui'

/** True once someone has tried to send the form, so every mistake may show. */
const Tried = createContext(false)

/** Shows what is missing and goes to the first mistake. Only calls `onSend` when nothing is wrong. */
export function CheckedForm({ className, onSend, onEdit, children }: { className: string; onSend: (e: FormEvent) => void; onEdit?: () => void; children: ReactNode }) {
  const [tried, setTried] = useState(false)
  return (
    <form className={className} noValidate onChange={onEdit} onSubmit={(e) => {
      e.preventDefault()
      flushSync(() => setTried(true))
      const wrong = e.currentTarget.querySelector<HTMLElement>('[aria-invalid=true]')
      if (wrong) { wrong.focus(); wrong.scrollIntoView({ block: 'center' }) } else onSend(e)
    }}><Tried value={tried}>{children}</Tried></form>
  )
}

/** Tries each value on its own, with the others known to be good, so every field gets its own message. */
export function mistakes<T extends object>(read: (raw: Record<string, unknown>) => unknown, form: T, good: T): Partial<Record<keyof T, string>> {
  return Object.fromEntries(Object.entries(form).flatMap(([key, value]) => {
    const answer = read({ ...good, [key]: value })
    return typeof answer === 'string' ? [[key, answer]] : []
  })) as Partial<Record<keyof T, string>>
}

interface Props {
  id: string; label: string; icon: IconName; value: string; onChange: (value: string) => void
  /** What is wrong with the value. It only shows after someone has left the field, never while they first type. */
  error?: string
  hint?: string; type?: 'text' | 'email' | 'tel' | 'password'; autoComplete?: string; placeholder?: string; maxLength?: number
  inputMode?: HTMLAttributes<HTMLElement>['inputMode']; rows?: number; half?: boolean
  /** For a password: whether it can be read, and what to do when the eye is pressed. */
  shown?: boolean; onShow?: () => void
}

export function Field({ id, label, icon, value, onChange, error, hint, type = 'text', rows, half, shown, onShow, ...rest }: Props) {
  const tried = useContext(Tried)
  const [left, setLeft] = useState(false)
  const bad = !!error && (tried || left && value !== ''), good = left && !error && value !== '' && !onShow && !rows
  const common = {
    id, value, ...rest, 'aria-invalid': bad || undefined, 'aria-describedby': bad || hint ? `${id}-note` : undefined, onBlur: () => setLeft(true),
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
  }
  return (
    <div className={`field${half ? '' : ' full'}${bad ? ' bad' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <div className="box">
        <Icon name={icon} />
        {rows ? <textarea rows={rows} {...common} /> : <input type={shown ? 'text' : type} {...common} />}
        {good && <span className="good"><Icon name="check" /></span>}
        {onShow && <button type="button" aria-label={shown ? 'Hide password' : 'Show password'} onClick={onShow}><Icon name={shown ? 'unseen' : 'seen'} /></button>}
      </div>
      <small id={`${id}-note`} role={bad ? 'alert' : undefined}>{bad ? error : hint}</small>
    </div>
  )
}

const levels = ['Too short', 'Weak', 'Fair', 'Good', 'Strong']
/** 0 to 4. Length counts most, because it helps most. */
export function passwordStrength(password: string) {
  if (password.length < 8) return 0
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((k) => k.test(password)).length
  return Math.min(4, 1 + Number(password.length >= 12) + Number(password.length >= 16) + Number(kinds >= 3))
}

/** Choosing a password: how strong it is, and typing it again to catch a slip. */
export function NewPassword({ value, onChange, error }: { value: string; onChange: (value: string) => void; error?: string }) {
  const [again, setAgain] = useState(''), [shown, setShown] = useState(false)
  const strength = passwordStrength(value)
  return (
    <>
      <div className="secret full">
        <Field id="account-password" label="Password" icon="lock" type="password" autoComplete="new-password" placeholder="At least 8 characters"
          value={value} onChange={onChange} error={error} shown={shown} onShow={() => setShown(!shown)} />
        {value && <div className="strength" data-level={strength}>
          <div aria-hidden="true">{[1, 2, 3, 4].map((n) => <i key={n} className={n <= strength ? 'on' : ''} />)}</div>
          <p aria-live="polite">Password strength: {levels[strength]}</p>
        </div>}
      </div>
      <Field id="account-again" label="Confirm password" icon="lock" type={shown ? 'text' : 'password'} autoComplete="new-password" placeholder="Type it again"
        value={again} onChange={setAgain} error={!again ? 'Type your password again.' : again !== value ? "The passwords don't match." : undefined} />
    </>
  )
}

/** What a button says while the form is being sent. */
export const Sending = ({ children }: { children: ReactNode }) => <><i className="spin" aria-hidden="true" />{children}</>
