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
  const toggle = () => {
    if (locked) {
      onLocked?.()
      return
    }
    onChange(!value)
  }

  return (
    <div className="onoff-block">
      <div className={locked ? 'onoff-row onoff-row--locked' : 'onoff-row'}>
        <span className="onoff-label">
          {label}
          {badge ? <span className="label-lock">{badge}</span> : null}
          {locked ? <span className="onoff-row-lock" aria-hidden>🔒</span> : null}
        </span>
        <button
          type="button"
          className={
            'onoff-switch' +
            (value ? ' onoff-switch--on' : '') +
            (locked ? ' onoff-switch--locked' : '')
          }
          role="switch"
          aria-checked={value}
          aria-label={`${label}, ${value ? 'enabled' : 'disabled'}`}
          onClick={toggle}
        >
          <span className="onoff-switch-slider" aria-hidden />
          <span className="onoff-switch-opt">Off</span>
          <span className="onoff-switch-opt">On</span>
        </button>
      </div>
      {description ? <p className="filter-hint filter-hint--onoff">{description}</p> : null}
    </div>
  )
}