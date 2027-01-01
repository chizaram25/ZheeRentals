import { useEffect, useState } from 'react'
import { isPreview } from './api/index.ts'

// The landing page is a normal website at /. Everything else is the app at /app/, which people can install.
// The preview build is a single page, so there both share one address.
export const onLanding = !isPreview && !/^\/app(\/|$)/.test(location.pathname)
export const landing = isPreview ? '#welcome' : '/'
/** The address of an app page, for links on the landing page. */
export const inApp = (route: string) => (isPreview ? `#${route}` : `/app/#${route}`)

/** Opened from its icon, without the browser around it. */
export const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

/** The page asked for. Empty means the app was just opened. */
const read = () => location.hash.replace(/^#/, '') || (isPreview || onLanding ? 'welcome' : '')

/** Sends old links, such as /#home, to where that page is now. Says whether it did. */
export function forward() {
  const route = read()
  if (onLanding && route !== 'welcome') location.replace(inApp(route))
  else if (!onLanding && !isPreview && route === 'welcome') location.replace(landing)
  else return false
  return true
}

export function useRoute() {
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const change = () => { if (!forward()) { setRoute(read()); window.scrollTo(0, 0) } }
    addEventListener('hashchange', change)
    return () => removeEventListener('hashchange', change)
  }, [])
  return route
}

export const go = (route: string) => { location.hash = route }
/** Where people go after signing out. The installed app stays in the app. */
export const leave = () => { if (isPreview || installed()) go(isPreview ? 'welcome' : ''); else location.assign(landing) }
