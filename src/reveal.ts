type Entrance = [selector: string, from: Keyframe, ms: number]

const up: Keyframe = { opacity: 0, transform: 'translateY(36px)' }

/** How each part of a page comes in the first time it is scrolled to. */
const entrances: Entrance[] = [
  ['.promise > div, .head, .occasions a, .offers a, .card, .grid > .summary, .panel, .ticks li, .fleet-car, .faq details', up, 650],
  ['.estimate-form > *, .day h2, .day li, .day p, .ask-first > div:first-child > *, .places > div', up, 650],
  ['.fleet-names button', { opacity: 0, transform: 'translateX(-36px)' }, 550],
  ['.bill', { opacity: 0, transform: 'translateX(56px)' }, 750],
  // Photos settle back into their frames, and the large one is uncovered from the top.
  ['.fleet-car > img, .occasions img, .card .picture img', { transform: 'scale(1.18)' }, 1100],
  ['.day > img', { clipPath: 'inset(0 0 100% 0)' }, 1000],
]
const everything = entrances.map(([selector]) => selector).join()

/**
 * Animates parts of the page as they are scrolled to, once each. Whatever is already on screen when a page opens
 * is left alone, so nobody waits for it. The browser runs the movement itself, so there is no work per scroll step.
 */
export function revealOnScroll(root: HTMLElement) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const seen = new WeakSet<Element>()
  const waiting = new WeakMap<Element, Animation>()

  const watch = new IntersectionObserver((entries) => {
    let turn = 0
    for (const { isIntersecting, target } of entries) {
      const animation = waiting.get(target)
      if (!isIntersecting || !animation) continue
      // Things that arrive together follow one another; a photo moves with the card around it.
      animation.effect!.updateTiming({ delay: Math.min(target.tagName === 'IMG' ? turn : turn++, 7) * 70 })
      animation.play()
      waiting.delete(target)
      watch.unobserve(target)
    }
  }, { rootMargin: '0px 0px -8% 0px' })

  const prepare = () => {
    if (calm.matches) return
    const fresh = [...root.querySelectorAll(everything)].filter((el) => !seen.has(el))
    const below = fresh.filter((el) => { seen.add(el); return el.getBoundingClientRect().top > innerHeight * .92 })
    for (const el of below) {
      const [, from, duration] = entrances.find(([selector]) => el.matches(selector))!
      const animation = el.animate([from, {}], { id: 'reveal', duration, easing: 'cubic-bezier(.2, .7, .2, 1)', fill: 'backwards' })
      animation.pause()
      waiting.set(el, animation)
      watch.observe(el)
    }
  }

  new MutationObserver(prepare).observe(root, { childList: true, subtree: true })
  prepare()
  // Paper has no scrolling, so show everything.
  addEventListener('beforeprint', () => document.getAnimations().forEach((a) => { if (a.id === 'reveal') a.finish() }))
}
