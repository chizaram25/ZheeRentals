import { useEffect, useState } from 'react'

const read = () => location.hash.replace(/^#/, '') || 'welcome'

export function useRoute() {
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const change = () => { setRoute(read()); window.scrollTo(0, 0) }
    addEventListener('hashchange', change)
    return () => removeEventListener('hashchange', change)
  }, [])
  return route
}

export const go = (route: string) => { location.hash = route }
