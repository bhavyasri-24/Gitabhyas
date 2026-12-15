type Props = {
  className?: string
  size?: number
}

/** Funnel filter — wide top, narrow pipe, diagonal cut at outlet (matches app glyph). */
export function FilterIcon({ className = '', size = 22 }: Props) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <path d="M3.25 5.25h17.5L14.15 11.85 14.35 19.35 9.1 21.35 9.85 11.85 3.25 5.25Z" />
    </svg>
  )
}