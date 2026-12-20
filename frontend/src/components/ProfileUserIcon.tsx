type Props = {
  size?: number
  className?: string
}

/** Person outline — app bar profile entry. */
export function ProfileUserIcon({ size = 20, className }: Props) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      <circle cx="12" cy="8" r="3.25" stroke="currentColor" strokeWidth="2" />
      <path
        d="M5.5 20.25c1.4-3.25 4.05-5 6.5-5s5.1 1.75 6.5 5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}