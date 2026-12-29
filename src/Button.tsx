import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Props = { line?: boolean; wide?: boolean; children: ReactNode } & (
  | { href: string }
  | ({ href?: undefined } & Pick<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'disabled'>)
)

/** A glass button, drawn in style.css. Red by default; `line` is the clear one. */
export function Button({ line, wide, children, ...rest }: Props) {
  const className = `button${line ? ' line' : ''}${wide ? ' wide' : ''}`
  return rest.href !== undefined
    ? <a className={className} href={rest.href}>{children}</a>
    : <button className={className} onClick={rest.onClick} disabled={rest.disabled}>{children}</button>
}
