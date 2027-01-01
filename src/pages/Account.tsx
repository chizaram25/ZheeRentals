import { useState, type FormEvent, type ReactNode } from 'react'
import { readAccount } from '../../shared/booking.ts'
import { ApiError, isPreview } from '../api/index.ts'
import { useStore } from '../store'
import { Button } from '../Button'
import { CheckedForm, Field, mistakes, NewPassword, Sending } from '../Field'
import { Icon } from '../ui'
import { leave } from '../router'
import { InstallButton } from '../Install'

export const problem = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong. Please try again.')

/** Passes every check, so one value at a time can be tested against it. */
export const goodAccount = { name: 'Ada', email: 'ada@example.com', password: 'long enough' }

/** Chooses between signing in and signing up. */
export const SignSwitch = ({ up, register = 'Create account', onChange }: { up: boolean; register?: string; onChange: (up: boolean) => void }) => (
  <div className="switch" role="group" aria-label="Sign in or sign up">
    <button type="button" aria-pressed={up} onClick={() => onChange(true)}>{register}</button>
    <button type="button" aria-pressed={!up} onClick={() => onChange(false)}>Sign in</button>
  </div>
)

export const PreviewNote = () => isPreview && <p className="notice"><b>Preview.</b> Accounts here stay in this browser only. Use a made-up password.</p>

/** Sign-in and sign-up in one form. With `only`, just the sign-in, and `above` goes under the heading. */
export function SignIn({ start = 'in', title = 'Welcome back', about = 'Sign in to book a car and see your trips.', only, above }: { start?: 'in' | 'up'; title?: string; about?: string; only?: boolean; above?: ReactNode }) {
  const { signIn, signUp, draft } = useStore()
  const [mode, setMode] = useState(start)
  const [form, setForm] = useState({ name: draft.name, email: '', password: '' })
  const [shown, setShown] = useState(false)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const up = mode === 'up'
  const set = (patch: Partial<typeof form>) => { setForm({ ...form, ...patch }); setError('') }
  const wrong = mistakes(readAccount, form, goodAccount)

  async function send() {
    if (sending) return
    setSending(true)
    setError('')
    try {
      await (up ? signUp(form) : signIn(form))
    } catch (e) {
      setError(problem(e))
      setSending(false)
    }
  }

  return (
    <CheckedForm key={mode} className="sign-in" onSend={send}>
      <div className={up ? 'intro' : 'intro centred'}>
        {!up && <span className="mark"><Icon name={only ? 'office' : 'car'} /></span>}
        <h1>{up ? 'Create your account' : title}</h1>
        <p className="muted">{up ? 'Then choose a company, a car and a driver for your day.' : about}</p>
      </div>
      {only ? above : <SignSwitch up={up} onChange={(yes) => { setMode(yes ? 'up' : 'in'); setError('') }} />}
      <div className="fields">
        {up && <Field id="account-name" label="Your full name" icon="profile" autoComplete="name" placeholder="Ada Okafor" value={form.name} onChange={(name) => set({ name })} error={wrong.name} />}
        <Field id="account-email" label="Email" icon="mail" type="email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={(email) => set({ email })} error={wrong.email} />
        {up ? <NewPassword value={form.password} onChange={(password) => set({ password })} error={wrong.password} />
          : <Field id="account-password" label="Password" icon="lock" type="password" autoComplete="current-password" value={form.password} onChange={(password) => set({ password })}
              error={form.password ? undefined : 'Enter your password.'} shown={shown} onShow={() => setShown(!shown)} />}
      </div>
      <PreviewNote />
      {error && <p className="error" role="alert">{error}</p>}
      <Button wide disabled={sending}>{sending ? <Sending>{up ? 'Creating your account' : 'Signing in'}</Sending> : up ? 'Create account' : <>Sign in<Icon name="next" /></>}</Button>
    </CheckedForm>
  )
}

export function Profile() {
  const { user, signOut, favourites, company, owner } = useStore()
  const [error, setError] = useState('')
  if (!user) return null
  return (
    <div className="narrow">
      <h1>{user.name}</h1>
      <p className="muted">{user.email}</p>
      <nav className="links" aria-label="Account">
        <a href="#bookings"><Icon name="bookings" />My bookings<Icon name="next" /></a>
        <a href="#favourites"><Icon name="heart" />Favourites ({favourites.length})<Icon name="next" /></a>
        {company && <a href="#my-company"><Icon name="car" />{company} dashboard<Icon name="next" /></a>}
        {owner && <a href="#companies-waiting"><Icon name="check" />Approve companies<Icon name="next" /></a>}
        <a href="#offers"><Icon name="tag" />Offers<Icon name="next" /></a>
        <a href="#account-settings"><Icon name="settings" />Settings<Icon name="next" /></a>
        <a href="#help"><Icon name="help" />Help<Icon name="next" /></a>
        <InstallButton row />
      </nav>
      {error && <p className="error" role="alert">{error}</p>}
      <Button line onClick={() => signOut().then(leave, (e) => setError(problem(e)))}>Sign out</Button>
    </div>
  )
}

/** A small form that reports how its own request went. */
export function Panel({ title, action, onSend, children }: { title: string; action: string; onSend: () => Promise<string | void>; children: ReactNode }) {
  const [note, setNote] = useState<{ ok: boolean; text: string }>()
  const [sending, setSending] = useState(false)
  async function send(e: FormEvent) {
    e.preventDefault()
    setSending(true)
    setNote(undefined)
    try {
      const text = await onSend()
      if (text) setNote({ ok: true, text })
    } catch (e) {
      setNote({ ok: false, text: problem(e) })
    }
    setSending(false)
  }
  return (
    <form className="panel" onSubmit={send}>
      <h2>{title}</h2>
      {children}
      {note && <p className={note.ok ? 'fine' : 'error'} role="status">{note.text}</p>}
      <Button disabled={sending}>{sending ? 'One moment…' : action}</Button>
    </form>
  )
}

export function Settings() {
  const { user, rename, changePassword, deleteAccount, company } = useStore()
  const [name, setName] = useState<string>()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [last, setLast] = useState('')
  if (!user) return null
  return (
    <div className="narrow">
      <a className="back" href="#profile"><Icon name="back" />Profile</a>
      <h1>Settings</h1>
      <Panel title="Your name" action="Save name" onSend={async () => { await rename(name ?? user.name); setName(undefined); return 'Name saved.' }}>
        <label>Full name<input id="settings-name" autoComplete="name" required value={name ?? user.name} onChange={(e) => setName(e.target.value)} /></label>
      </Panel>
      <Panel title="Password" action="Change password" onSend={async () => { await changePassword(current, next); setCurrent(''); setNext(''); return 'Password changed. Other devices are signed out.' }}>
        <label>Current password<input id="settings-current-password" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} /></label>
        <label>New password<input id="settings-new-password" type="password" autoComplete="new-password" required minLength={8} value={next} onChange={(e) => setNext(e.target.value)} /></label>
      </Panel>
      <Panel title="Delete account" action="Delete my account" onSend={async () => { await deleteAccount(last); leave() }}>
        <p>This removes your account, favourites and bookings for good, and frees any cars you have booked.{company && ` It also removes ${company} and its cars from the site.`}</p>
        <label>Enter your password to confirm<input id="settings-delete-password" type="password" autoComplete="current-password" required value={last} onChange={(e) => setLast(e.target.value)} /></label>
      </Panel>
    </div>
  )
}
