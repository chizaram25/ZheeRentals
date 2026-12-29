import { lazy, Suspense, type ButtonHTMLAttributes, type ReactNode } from 'react'

// OneKit UI's liquid glass (src/glass) loads after the page. Until then, and on devices
// that cannot draw it, buttons keep the frosted look from style.css.
const GlassLayer = lazy(() => import('./glass/glass-layer.tsx').then((m) => ({ default: m.GlassLayer })))
const plain = matchMedia('(prefers-reduced-transparency: reduce), (forced-colors: active)').matches

/** The glass behind a button. With a tint, it takes the button's own background colour. */
export const Glass = ({ tint }: { tint?: number }) => plain ? null : (
  <Suspense><GlassLayer material={tint ? 'tinted' : 'clear'} surface={tint ? 'liquid' : 'hybrid'} tint={tint} /></Suspense>
)

type Props = { line?: boolean; wide?: boolean; children: ReactNode } & (
  | { href: string }
  | ({ href?: undefined } & Pick<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'disabled'>)
)

export function Button({ line, wide, children, ...rest }: Props) {
  const className = `button${line ? ' line' : ''}${wide ? ' wide' : ''}`
  const inside = <><Glass tint={line ? 0.6 : 0.9} />{children}</>
  return rest.href !== undefined
    ? <a data-glass-host="" className={className} href={rest.href}>{inside}</a>
    : <button data-glass-host="" className={className} onClick={rest.onClick} disabled={rest.disabled}>{inside}</button>
}
