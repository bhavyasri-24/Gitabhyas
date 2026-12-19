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
  /** Distinct `name` per screen reduces browser autofill cross-leak between users. */
  inputName?: string
}

function EyeOpenIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2" />
    </svg>
  )
}

function EyeClosedIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a17.2 17.2 0 0 1-3.6 4.5M6.7 6.7A17.7 17.7 0 0 0 2 12s3.5 7 10 7a10.8 10.8 0 0 0 4.9-1.2"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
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
  inputName,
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

  const wrapClass =
    'auth-input-wrap' + (showMatchTick ? ' auth-input-wrap--match' : '')

  return (
    <label className="auth-label" htmlFor={id}>
      <span className="auth-label-row">
        <span>{label}</span>
      </span>
      <div className={wrapClass}>
        <input
          id={id}
          name={inputName}
          className="auth-input auth-input--padded"
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          value={value}
          onChange={(ev) => onChange(ev.target.value)}
          required={required}
          minLength={minLength}
        />
        <div className="auth-input-actions">
          <button
            type="button"
            className="auth-show-pw"
            onClick={() => setVisible((v) => !v)}
            aria-pressed={visible}
            aria-label={visible ? 'Hide password' : 'Show password'}
          >
            {visible ? <EyeClosedIcon /> : <EyeOpenIcon />}
          </button>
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
        </div>
      </div>
    </label>
  )
}