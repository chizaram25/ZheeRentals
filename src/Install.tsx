import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { isPreview } from './api/index.ts'
import { Button } from './Button'
import { installed, onLanding } from './router'
import { Icon } from './ui'

/** Chrome, Edge and Samsung Internet send this when the app can be installed. */
interface InstallEvent extends Event { prompt(): Promise<unknown> }
let offer: InstallEvent | undefined
const changed = new Set<() => void>()
const tell = () => changed.forEach((f) => f())

/** Makes the app installable and able to open offline. Called once, before anything is drawn, so the browser's offer is not missed. */
export function setUpApp() {
  if (isPreview || onLanding) return
  // Without its last slash the address is outside the app, and the browser would not offer to install it.
  if (!location.pathname.startsWith('/app/')) history.replaceState(null, '', `/app/${location.hash}`)
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e as InstallEvent; tell() })
  addEventListener('appinstalled', () => { offer = undefined; tell() })
  if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => { navigator.serviceWorker.register('/app/sw.js').catch(() => { /* it still works as a website */ }) })
}

// iPhones and iPads cannot be asked, so people are shown how. An iPad says it is a Mac, but a Mac has no touch screen.
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/** Shown only where the app can be installed and is not yet. */
export function InstallButton({ row }: { row?: boolean }) {
  const [, redraw] = useState(0)
  const steps = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const f = () => redraw((n) => n + 1)
    changed.add(f)
    return () => { changed.delete(f) }
  }, [])
  if (isPreview || onLanding || installed() || !(offer || apple)) return null
  async function install() {
    if (!offer) return steps.current!.showModal()
    const asked = offer
    offer = undefined // it can only be used once; the browser sends another if people say no
    await asked.prompt().catch(() => {})
    tell()
  }
  return (
    <>
      <button type="button" className={row ? 'install-row' : 'install'} onClick={install}><Icon name="install" />Install app</button>
      {createPortal(<dialog ref={steps} className="install-steps" aria-labelledby={row ? 'install-title-row' : 'install-title'} onClick={(e) => { if (e.target === steps.current) steps.current.close() }}>
        <div>
          <h2 id={row ? 'install-title-row' : 'install-title'}>Put ZheeRentals on your Home Screen</h2>
          <ol className="joining">
            <li><b>Tap Share</b><span>It is in your browser's menu or toolbar.</span></li>
            <li><b>Choose Add to Home Screen</b><span>Scroll down the list if you do not see it.</span></li>
            <li><b>Tap Add</b><span>Open ZheeRentals from its icon and sign in.</span></li>
          </ol>
          <Button wide onClick={() => steps.current!.close()}>Got it</Button>
        </div>
      </dialog>, document.body)}
    </>
  )
}

export function useOnline() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const change = () => setOnline(navigator.onLine)
    addEventListener('online', change)
    addEventListener('offline', change)
    return () => { removeEventListener('online', change); removeEventListener('offline', change) }
  }, [])
  return online
}
