import { useEffect, useRef, useState } from 'react'
import { Icon } from './ui'
import phoneStill from './video/hero-phone.jpg'
import phoneVideo from './video/hero-phone.mp4'
import wideStill from './video/hero-wide.jpg'
import wideVideo from './video/hero-wide.mp4'

const PHONE = '(max-width: 700px)'

/** The moving picture behind the headline. A still shows first, and stays if the visitor prefers less motion or data. */
export function HeroVideo() {
  const video = useRef<HTMLVideoElement>(null)
  const [calm] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches
    || !!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData)
  const [src] = useState(() => matchMedia(PHONE).matches ? phoneVideo : wideVideo)
  const [paused, setPaused] = useState(calm)
  const [started, setStarted] = useState(false)

  useEffect(() => {
    const el = video.current
    if (!el || paused) return
    // Playing off screen would waste battery and slow scrolling.
    const watch = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) el.play().catch(() => { /* the browser refused, so the still stays */ })
      else el.pause()
    })
    watch.observe(el)
    return () => { watch.disconnect(); el.pause() }
  }, [paused])

  return (
    <div className="hero-video">
      <picture>
        <source media={PHONE} srcSet={phoneStill} />
        <img src={wideStill} alt="" />
      </picture>
      <video ref={video} className={started ? 'on' : undefined} src={src} preload={calm ? 'none' : 'auto'} muted loop playsInline aria-hidden="true" tabIndex={-1}
        onPlaying={() => setStarted(true)} />
      <button type="button" aria-label={paused ? 'Play background video' : 'Pause background video'} onClick={() => setPaused(!paused)}>
        <Icon name={paused ? 'play' : 'pause'} />
      </button>
    </div>
  )
}
