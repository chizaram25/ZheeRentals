// Lets the installed app open quickly, and offline. It looks after /app/ only, never the landing page.
// Kept on the device: the app's own files and car photos. Never kept: accounts, prices, bookings or any other data.
const FILES = 'zr-files-1', PHOTOS = 'zr-photos-1', PAGE = '/app/', PHOTOS_KEPT = 80, PATIENCE = 4000

/** The scripts, styles and main fonts a version of the page needs to open. */
async function needs(html) {
  const files = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1])
  for (const css of files.filter((f) => f.endsWith('.css'))) {
    const text = await (await fetch(css)).text()
    files.push(...[...text.matchAll(/url\(["']?([^"')]+-latin-wght[^"')]+\.woff2)/g)].map((m) => new URL(m[1], new URL(css, location.origin)).pathname))
  }
  return files
}

/** Keeps a page with everything it needs, or keeps the old one if any of it fails to arrive. */
async function keep(page) {
  const html = await page.text(), cache = await caches.open(FILES), old = await cache.match(PAGE)
  if (old && (await old.text()) === html) return
  const files = await needs(html)
  await cache.addAll(files)
  await cache.put(PAGE, new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }))
  for (const request of await cache.keys()) {
    const { pathname } = new URL(request.url)
    if (pathname !== PAGE && !files.includes(pathname)) await cache.delete(request)
  }
}

self.addEventListener('install', (e) => {
  self.skipWaiting()
  e.waitUntil(fetch(PAGE, { cache: 'no-cache' }).then((page) => { if (!page.ok) throw new Error('No page'); return keep(page) }))
})
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith('zr-') && name !== FILES && name !== PHOTOS) await caches.delete(name)
  await self.clients.claim()
})()))

/** The newest page, or the kept one when there is no connection or it is very slow. */
function openPage(e) {
  const fresh = fetch(e.request).then((page) => {
    if (page.ok) e.waitUntil(keep(page.clone()).catch(() => {}))
    return page
  })
  e.waitUntil(fresh.catch(() => {}))
  const kept = () => caches.match(PAGE)
  const slow = new Promise((done) => setTimeout(done, PATIENCE)).then(kept)
  const good = fresh.then((page) => (page.status >= 500 ? kept().then((k) => k ?? page) : page), () => kept().then((k) => k ?? Response.error()))
  return Promise.race([good, slow.then((k) => k ?? good)])
}

/** Files and photos whose address changes whenever they do, so a kept one is always right. */
async function kept(e, name) {
  const found = await caches.match(e.request)
  if (found) return found
  const answer = await fetch(e.request)
  if (answer.ok) {
    const copy = answer.clone()
    e.waitUntil((async () => {
      const cache = await caches.open(name)
      await cache.put(e.request, copy)
      if (name === PHOTOS) for (const old of (await cache.keys()).slice(0, -PHOTOS_KEPT)) await cache.delete(old)
    })().catch(() => { /* the device is full */ }))
  }
  return answer
}

self.addEventListener('fetch', (e) => {
  const { pathname, origin } = new URL(e.request.url)
  if (e.request.method !== 'GET' || origin !== location.origin) return
  if (e.request.mode === 'navigate') { if (pathname === PAGE || pathname === '/app') e.respondWith(openPage(e)) }
  else if (/^\/assets\/.+\.(js|css|woff2|jpg|png|svg)$/.test(pathname)) e.respondWith(kept(e, FILES))
  else if (pathname.startsWith('/api/photos/')) e.respondWith(kept(e, PHOTOS))
})
