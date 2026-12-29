import { useState, type FormEvent, type ReactNode } from 'react'
import { ApiError, isPreview } from '../api/index.ts'
import { useStore } from '../store'
import { Button } from '../Button'
import { Icon } from '../ui'
import { go } from '../router'

export const problem = (e: unknown) => (e instanceof ApiError ? e.message : 'Something went wrong. Please try again.')

/** Sign-in and sign-up in one form. `onDone` runs once the visitor is signed in. */
export function SignIn({ start = 'in', title, register = 'Create account', onDone }: { start?: 'in' | 'up'; title?: string; register?: string; onDone?: () => void }) {
  const { signIn, signUp, draft } = useStore()
  const [mode, setMode] = useState(start)
  const [form, setForm] = useState({ name: draft.name, email: '', password: '' })
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const up = mode === 'up'
  const set = (patch: Partial<typeof form>) => { setForm({ ...form, ...patch }); setError('') }

  async function send(e: FormEvent) {
    e.preventDefault()
    setSending(true)
    setError('')
    try {
      await (up ? signUp(form) : signIn(form))
      onDone?.()
    } catch (e) {
      setError(problem(e))
      setSending(false)
    }
  }

  return (
    <form className="sign-in" onSubmit={send}>
      <h1>{title ?? (up ? 'Create your account' : 'Welcome back')}</h1>
      <div className="switch" role="group" aria-label="Sign in or create an account">
        <button type="button" aria-pressed={!up} onClick={() => { setMode('in'); setError('') }}>Sign in</button>
        <button type="button" aria-pressed={up} onClick={() => { setMode('up'); setError('') }}>{register}</button>
      </div>
      {up && <label>Your full name<input id="account-name" autoComplete="name" required value={form.name} onChange={(e) => set({ name: e.target.value })} /></label>}
      <label>Email<input id="account-email" type="email" autoComplete="email" required value={form.email} onChange={(e) => set({ email: e.target.value })} /></label>
      <label>Password<input id="account-password" type="password" autoComplete={up ? 'new-password' : 'current-password'} required minLength={up ? 8 : undefined}
        value={form.password} onChange={(e) => set({ password: e.target.value })} />{up && <small>At least 8 characters</small>}</label>
      {isPreview && <p className="notice"><b>Preview.</b> Accounts here stay in this browser only. Use a made-up password.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <Button wide disabled={sending}>{sending ? 'One moment…' : up ? 'Create account' : 'Sign in'}</Button>
    </form>
  )
}

export function Profile() {
  const { user, signOut, favourites, company, owner } = useStore()
  const [error, setError] = useState('')
  if (user === undefined) return null
  if (!user) return <div className="narrow"><SignIn /></div>
  return (
    <div className="narrow">
      <h1>{user.name}</h1>
      <p className="muted">{user.email}</p>
      <nav className="links" aria-label="Account">
        <a href="#bookings"><Icon name="bookings" />My bookings<Icon name="next" /></a>
        <a href="#favourites"><Icon name="heart" />Favourites ({favourites.length})<Icon name="next" /></a>
        <a href={company ? '#my-company' : '#join'}><Icon name="car" />{company ? `${company} dashboard` : 'Register your rental company'}<Icon name="next" /></a>
        {owner && <a href="#companies-waiting"><Icon name="check" />Approve companies<Icon name="next" /></a>}
        <a href="#offers"><Icon name="tag" />Offers<Icon name="next" /></a>
        <a href="#account-settings"><Icon name="settings" />Settings<Icon name="next" /></a>
        <a href="#help"><Icon name="help" />Help<Icon name="next" /></a>
      </nav>
      {error && <p className="error" role="alert">{error}</p>}
      <Button line onClick={() => signOut().then(() => go('home'), (e) => setError(problem(e)))}>Sign out</Button>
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
  if (user === undefined) return null
  if (!user) return <div className="narrow"><SignIn title="Sign in to change your settings" /></div>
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
      <Panel title="Delete account" action="Delete my account" onSend={async () => { await deleteAccount(last); go('home') }}>
        <p>This removes your account, favourites and bookings for good, and frees any cars you have booked.{company && ` It also removes ${company} and its cars from the site.`}</p>
        <label>Enter your password to confirm<input id="settings-delete-password" type="password" autoComplete="current-password" required value={last} onChange={(e) => setLast(e.target.value)} /></label>
      </Panel>
    </div>
  )
}
