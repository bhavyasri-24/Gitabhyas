import type { FormEvent, ReactNode } from 'react'
import type { OtpPurpose } from '../../api/auth'
import { OtpBoxes, OTP_DIGIT_COUNT } from './OtpBoxes'
import './Auth.css'

function ShieldIcon() {
  return (
    <span className="msg91-otp-shield" aria-hidden>
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
        <path
          d="M12 3l7 3v6c0 4.5-3 7.4-7 9-4-1.6-7-4.5-7-9V6l7-3Z"
          fill="currentColor"
          opacity="0.18"
        />
        <path
          d="M12 3l7 3v6c0 4.5-3 7.4-7 9-4-1.6-7-4.5-7-9V6l7-3Z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="M9 12l2 2 4-4"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}

export type OtpStepPanelProps = {
  maskedPhone: string
  purpose: OtpPurpose
  otp: string
  onOtpChange: (value: string) => void
  busy: boolean
  verifying: boolean
  sending: boolean
  error: string | null
  info: string | null
  expired: boolean
  resendSeconds: number
  resendDisabled: boolean
  onResend: () => void
  onSubmit: (e: FormEvent) => void
  captcha?: ReactNode
  loadingHint?: string | null
  captchaPending?: boolean
  expiredHint?: string
}

export function OtpStepPanel({
  maskedPhone,
  purpose,
  otp,
  onOtpChange,
  busy,
  verifying,
  sending,
  error,
  info,
  expired,
  resendSeconds,
  resendDisabled,
  onResend,
  onSubmit,
  captcha,
  loadingHint,
  captchaPending = false,
  expiredHint = 'Code expired. Resend below (max 2 resends).',
}: OtpStepPanelProps) {
  return (
    <form className="auth-form msg91-otp-form" onSubmit={onSubmit}>
      <div className="msg91-otp-panel">
        <ShieldIcon />
        <p className="msg91-otp-lead">
          Enter the 6-digit code sent to <strong>{maskedPhone}</strong>
        </p>
        {purpose === 'reset' ? (
          <p className="msg91-otp-sub">Password reset verification</p>
        ) : null}

        {captcha}
        {loadingHint ? (
          <p className="auth-hint auth-hint--loading" role="status" aria-busy="true">
            <span className="auth-hint-spinner" aria-hidden />
            {loadingHint}
          </p>
        ) : null}
        {captchaPending ? (
          <p className="auth-hint" role="status">
            Complete the security check above. We will send your SMS code automatically.
          </p>
        ) : null}
        {info && !error && !captchaPending ? (
          <p className="auth-hint" role="status">
            {info}
          </p>
        ) : null}
        {error ? (
          <p className="auth-error" role="alert">
            {error}
          </p>
        ) : null}
        {expired ? <p className="auth-hint">{expiredHint}</p> : null}

        <OtpBoxes value={otp} onChange={onOtpChange} disabled={busy} length={OTP_DIGIT_COUNT} />

        <button
          type="submit"
          className="auth-btn auth-btn--primary msg91-verify-btn"
          disabled={busy || otp.trim().length < OTP_DIGIT_COUNT}
        >
          {verifying ? 'Verifying…' : 'Verify'}
        </button>

        <button
          type="button"
          className="auth-btn auth-btn--ghost msg91-resend-sms"
          disabled={resendDisabled}
          onClick={onResend}
        >
          {sending
            ? 'Sending…'
            : resendSeconds > 0
              ? `Resend SMS (${resendSeconds}s)`
              : 'Resend SMS'}
        </button>
      </div>
    </form>
  )
}