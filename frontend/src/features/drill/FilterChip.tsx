import type { ReactNode } from 'react'

type Props = {
  children: ReactNode
  active?: boolean
  locked?: boolean
  wide?: boolean
  className?: string
  'aria-pressed'?: boolean
  onClick: () => void
}

export function FilterChip({
  children,
  active = false,
  locked = false,
  wide = false,
  className = '',
  'aria-pressed': ariaPressed,
  onClick,
}: Props) {
  const classes = [
    'chip',
    'filter-chip',
    wide ? 'chip--wide' : '',
    locked ? 'chip--locked' : '',
    active ? 'active' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <button type="button" className={classes} onClick={onClick} aria-pressed={ariaPressed}>
      {locked ? (
        <span className="chip-lock" aria-hidden>
          🔒
        </span>
      ) : null}
      <span className="chip-label">{children}</span>
    </button>
  )
}