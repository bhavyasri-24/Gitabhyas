import { useState, type FormEvent } from 'react'
import { ApiError } from '../../api/http'
import {
  completeOnboarding,
  fetchAuthStatus,
  login,
  resetPassword,
  sendOtp,
  verifyOtp,
  type AuthStatus,
  type OtpPurpose,
} from '../../api/auth'
import { getDeviceId } from '../../lib/deviceId'
import { useAuth } from './AuthContext'
import { INDIAN_STATES_AND_UTS } from './indianStates'
import { PasswordField } from './PasswordField'
import './Auth.css'

type Step = 'phone' | 'otp' | 'login' | 'onboarding' | 'reset-password'

const STEP_ORDER: Step[] = ['phone', 'otp', 'onboarding']

function stepIndex(step: Step): number {
  if (step === 'login' || step === 'reset-password') return 0
  if (step === 'phone') return 0
  if (step === 'otp') return 1
  return 2
}

export function AuthFlow() {
  const { setSession } = useAuth()
  const [step, setStep] = useState<Step>('phone')
  const [phone, setPhone] = useState('')
  const [purpose, setPurpose] = useState<OtpPurpose>('signup')
  const [statusHint, setStatusHint] = useState<AuthStatus | null>(null)
  const [otp, setOtp] = useState('')
  const [setupToken, setSetupToken] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [name, setName] = useState('')
  const [dob, setDob] = useState('')
  const [stateRegion, setStateRegion] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [otpExpiresIn, setOtpExpiresIn] = useState<number | null>(null)

  const clearError = () => setError(null)

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  const onContinuePhone = (e: FormEvent) => {
    e.preventDefault()
    void run(async () => {
      const { status } = await fetchAuthStatus(phone.trim())
      setStatusHint(status)
      if (status === 'needs_login') {
        setStep('login')
        return
      }
      setPurpose('signup')
      const sent = await sendOtp(phone.trim(), 'signup')
      setOtpExpiresIn(sent.expires_in)
      setStep('otp')
    })
  }

  const onSendOtp = (p: OtpPurpose) => {
    setPurpose(p)
    void run(async () => {
      const sent = await sendOtp(phone.trim(), p)
      setOtpExpiresIn(sent.expires_in)
      setStep('otp')
    })
  }

  const onVerifyOtp = (e: FormEvent) => {
    e.preventDefault()
    void run(async () => {
      const res = await verifyOtp(phone.trim(), purpose, otp.trim())
      setSetupToken(res.setup_token)
      if (purpose === 'reset') {
        setStep('reset-password')
      } else {
        setStep('onboarding')
      }
    })
  }

  const onLogin = (e: FormEvent) => {
    e.preventDefault()
    void run(async () => {
      const tokens = await login(phone.trim(), password, getDeviceId())
      setSession(tokens.access_token, tokens.refresh_token)
    })
  }

  const onCompleteOnboarding = (e: FormEvent) => {
    e.preventDefault()
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    void run(async () => {
      const tokens = await completeOnboarding({
        setup_token: setupToken,
        password,
        confirm_password: confirmPassword,
        name: name.trim(),
        dob: dob.trim(),
        state: stateRegion.trim(),
        device_id: getDeviceId(),
      })
      setSession(tokens.access_token, tokens.refresh_token)
    })
  }

  const onResetPassword = (e: FormEvent) => {
    e.preventDefault()
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    void run(async () => {
      await resetPassword({
        setup_token: setupToken,
        password,
        confirm_password: confirmPassword,
      })
      setPassword('')
      setConfirmPassword('')
      setStep('login')
      setError(null)
      alert('Password updated. Log in with your new password.')
    })
  }

  const titleForStep: Record<Step, string> = {
    phone: 'Welcome to Gitabhyas',
    otp: 'Enter verification code',
    login: 'Welcome back',
    onboarding: 'Almost there',
    'reset-password': 'Choose a new password',
  }

  const showProgress = step === 'phone' || step === 'otp' || step === 'onboarding'
  const passwordsMatch =
    password.length >= 8 && confirmPassword.length >= 8 && password === confirmPassword

  return (
    <div className="auth-shell">
      <div className="auth-card" key={step}>
        <header className="auth-header">
          <p className="auth-eyebrow">Gita practice</p>
          <h1 className="auth-title">{titleForStep[step]}</h1>
          {statusHint && step === 'otp' ? (
            <p className="auth-subtitle">
              {statusHint === 'needs_onboarding'
                ? 'Finish setting up your account.'
                : 'Verify your phone to continue.'}
            </p>
          ) : null}
          {step === 'onboarding' ? (
            <p className="auth-subtitle">A few details, then you can recite.</p>
          ) : null}
        </header>

        {showProgress ? (
          <div className="auth-progress" aria-label="Sign-up progress">
            {STEP_ORDER.map((s, i) => (
              <span
                key={s}
                className={
                  i <= stepIndex(step) ? 'auth-progress-dot auth-progress-dot--on' : 'auth-progress-dot'
                }
              />
            ))}
          </div>
        ) : null}

        {error ? (
          <p className="auth-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="auth-body">
          {step === 'phone' ? (
            <form className="auth-form" onSubmit={onContinuePhone}>
              <label className="auth-label">
                Phone number
                <input
                  className="auth-input"
                  type="tel"
                  autoComplete="tel"
                  placeholder="9876543210 or +91…"
                  value={phone}
                  onChange={(ev) => {
                    setPhone(ev.target.value)
                    clearError()
                  }}
                  required
                />
              </label>
              <button type="submit" className="auth-btn auth-btn--primary" disabled={busy}>
                Continue
              </button>
            </form>
          ) : null}

          {step === 'otp' ? (
            <form className="auth-form" onSubmit={onVerifyOtp}>
              <p className="auth-hint">
                Code sent to <strong>{phone}</strong>
                {otpExpiresIn ? ` · valid ~${Math.round(otpExpiresIn / 60)} min` : ''}.
                <br />
                Dev: check the API terminal for <code>SMS_DRY_RUN</code>.
              </p>
              <label className="auth-label">
                OTP
                <input
                  className="auth-input auth-input--otp"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="6 digits"
                  value={otp}
                  onChange={(ev) => setOtp(ev.target.value)}
                  required
                />
              </label>
              <button type="submit" className="auth-btn auth-btn--primary" disabled={busy}>
                Verify
              </button>
              <button
                type="button"
                className="auth-btn auth-btn--ghost"
                disabled={busy}
                onClick={() => onSendOtp(purpose)}
              >
                Resend code
              </button>
              <button type="button" className="auth-link" onClick={() => setStep('phone')}>
                Change phone
              </button>
            </form>
          ) : null}

          {step === 'login' ? (
            <form className="auth-form" onSubmit={onLogin}>
              <p className="auth-hint">
                Logging in as <strong>{phone}</strong>
              </p>
              <PasswordField
                label="Password"
                value={password}
                onChange={setPassword}
                autoComplete="current-password"
              />
              <button type="submit" className="auth-btn auth-btn--primary" disabled={busy}>
                Log in
              </button>
              <button
                type="button"
                className="auth-link"
                onClick={() => {
                  setPurpose('reset')
                  void run(async () => {
                    await sendOtp(phone.trim(), 'reset')
                    setOtpExpiresIn(300)
                    setStep('otp')
                  })
                }}
              >
                Forgot password?
              </button>
              <button type="button" className="auth-link" onClick={() => setStep('phone')}>
                Different phone
              </button>
            </form>
          ) : null}

          {step === 'onboarding' ? (
            <form className="auth-form" onSubmit={onCompleteOnboarding}>
              <label className="auth-label">
                Name
                <input
                  className="auth-input"
                  value={name}
                  onChange={(ev) => setName(ev.target.value)}
                  placeholder="Your name"
                  required
                />
              </label>
              <label className="auth-label">
                Date of birth
                <input
                  className="auth-input"
                  type="date"
                  value={dob}
                  onChange={(ev) => setDob(ev.target.value)}
                  required
                />
              </label>
              <label className="auth-label">
                State
                <select
                  className="auth-input auth-select"
                  value={stateRegion}
                  onChange={(ev) => setStateRegion(ev.target.value)}
                  required
                >
                  <option value="" disabled>
                    Select your state
                  </option>
                  {INDIAN_STATES_AND_UTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <PasswordField
                label="Password"
                value={password}
                onChange={setPassword}
                autoComplete="new-password"
                matchWith={confirmPassword}
                showMatchTick={passwordsMatch}
              />
              <PasswordField
                label="Confirm password"
                value={confirmPassword}
                onChange={setConfirmPassword}
                autoComplete="new-password"
                matchWith={password}
                showMatchTick
              />
              <button
                type="submit"
                className="auth-btn auth-btn--primary"
                disabled={busy || !passwordsMatch}
              >
                Start practice
              </button>
            </form>
          ) : null}

          {step === 'reset-password' ? (
            <form className="auth-form" onSubmit={onResetPassword}>
              <PasswordField
                label="New password"
                value={password}
                onChange={setPassword}
                autoComplete="new-password"
                matchWith={confirmPassword}
                showMatchTick={passwordsMatch}
              />
              <PasswordField
                label="Confirm password"
                value={confirmPassword}
                onChange={setConfirmPassword}
                autoComplete="new-password"
                matchWith={password}
                showMatchTick
              />
              <button
                type="submit"
                className="auth-btn auth-btn--primary"
                disabled={busy || !passwordsMatch}
              >
                Update password
              </button>
            </form>
          ) : null}
        </div>
      </div>
    </div>
  )
}