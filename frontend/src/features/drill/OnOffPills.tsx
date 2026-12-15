type Props = {
  label: string
  description?: string
  value: boolean
  locked?: boolean
  badge?: string
  onChange: (on: boolean) => void
  onLocked?: () => void
}

export function OnOffPills({
  label,
  description,
  value,
  locked = false,
  badge,
  onChange,
  onLocked,
}: Props) {
  const trySet = (on: boolean) => {
    if (locked) {
      if (on) onLocked?.()
      return
    }
    onChange(on)
  }

  return (
    <div className="onoff-block">
      <div className={locked ? 'onoff-row onoff-row--locked' : 'onoff-row'}>
        <span className="onoff-label">
          {label}
          {badge ? <span className="label-lock">{badge}</span> : null}
          {locked ? <span className="onoff-row-lock" aria-hidden>🔒</span> : null}
        </span>
        <div className="onoff-pair" role="group" aria-label={`${label} on or off`}>
          <button
            type="button"
            className={!value ? 'onoff-pill onoff-pill--selected' : 'onoff-pill'}
            aria-pressed={!value}
            onClick={() => trySet(false)}
          >
            Off
          </button>
          <button
            type="button"
            className={value ? 'onoff-pill onoff-pill--selected' : 'onoff-pill'}
            aria-pressed={value}
            onClick={() => trySet(true)}
          >
            On
          </button>
        </div>
      </div>
      {description ? <p className="filter-hint filter-hint--onoff">{description}</p> : null}
    </div>
  )
}