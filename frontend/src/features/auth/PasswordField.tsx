import { useId, useState } from 'react'

type Props = {
  label: string
  value: string
  onChange: (value: string) => void
  autoComplete?: string
  required?: boolean
  minLength?: number
  /** When set, show green tick when value equals this string (confirm field). */
  matchWith?: string
  /** Show tick on this row when passwords match (typically confirm row). */
  showMatchTick?: boolean
}

export function PasswordField({
  label,
  value,
  onChange,
  autoComplete,
  required = true,
  minLength = 8,
  matchWith,
  showMatchTick = false,
}: Props) {
  const id = useId()
  const [visible, setVisible] = useState(false)

  const matches =
    showMatchTick &&
    matchWith !== undefined &&
    value.length >= minLength &&
    matchWith.length >= minLength &&
    value === matchWith

  const mismatch =
    showMatchTick && value.length > 0 && matchWith !== undefined && matchWith.length > 0 && value !== matchWith

  return (
    <label className="auth-label" htmlFor={id}>
      <span className="auth-label-row">
        <span>{label}</span>
        {showMatchTick && matches ? (
          <span className="auth-match auth-match--ok" aria-label="Passwords match">
            ✓
          </span>
        ) : null}
        {showMatchTick && mismatch && value.length >= minLength ? (
          <span className="auth-match auth-match--bad" aria-label="Passwords do not match">
            ✕
          </span>
        ) : null}
      </span>
      <div className="auth-input-wrap">
        <input
          id={id}
          className="auth-input auth-input--padded"
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          value={value}
          onChange={(ev) => onChange(ev.target.value)}
          required={required}
          minLength={minLength}
        />
        <button
          type="button"
          className="auth-show-pw"
          onClick={() => setVisible((v) => !v)}
          aria-pressed={visible}
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      </div>
    </label>
  )
}