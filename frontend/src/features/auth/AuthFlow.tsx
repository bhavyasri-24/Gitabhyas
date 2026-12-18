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
import { isMsg91WidgetEnabled } from './msg91/config'
import { Msg91OtpStep } from './Msg91OtpStep'
import { OtpBoxes, OTP_DIGIT_COUNT } from './OtpBoxes'
import { PasswordField } from './PasswordField'
import './Auth.css'

const useMsg91Widget = isMsg91WidgetEnabled()

type Step = 'phone' | 'otp' | 'login' | 'onboarding' | 'reset-password'
type PhoneIntent = 'register' | 'login'

type ProgressFlow = 'register' | 'login' | 'reset'

function AuthBackIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M15 6l-6 6 6 6"
        stroke="currentColor"
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function resolveProgressFlow(
  step: Step,
  phoneIntent: PhoneIntent,
  purpose: OtpPurpose,
): ProgressFlow | null {
  if (step === 'onboarding') return 'register'
  if (step === 'reset-password') return 'reset'
  if (step === 'otp') return purpose === 'reset' ? 'reset' : 'register'
  if (step === 'login') return 'login'
  if (step === 'phone') return phoneIntent === 'register' ? 'register' : 'login'
  return null
}

function progressStepCount(flow: ProgressFlow): number {
  return flow === 'register' ? 3 : 2
}

function progressActiveIndex(flow: ProgressFlow, step: Step): number {
  if (flow === 'register') {
    if (step === 'phone') return 0
    if (step === 'otp') return 1
    return 2
  }
  if (flow === 'login') {
    if (step === 'phone') return 0
    return 1
  }
  if (step === 'otp') return 0
  return 1
}

function progressAriaLabel(flow: ProgressFlow): string {
  if (flow === 'register') return 'Registration progress'
  if (flow === 'login') return 'Log in progress'
  return 'Password reset progress'
}

export function AuthFlow() {
  const { setSession } = useAuth()
  const [step, setStep] = useState<Step>('phone')
  const [phoneIntent, setPhoneIntent] = useState<PhoneIntent>('register')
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
      if (phoneIntent === 'login') {
        if (status !== 'needs_login') {
          setError('No account for this number. Register instead.')
          return
        }
        setStep('login')
        return
      }
      if (status === 'needs_login') {
        setError('This number is already registered. Use Log in.')
        return
      }
      setPurpose('signup')
      if (useMsg91Widget) {
        setOtpExpiresIn(300)
        setStep('otp')
      } else {
        const sent = await sendOtp(phone.trim(), 'signup')
        setOtpExpiresIn(sent.expires_in)
        setStep('otp')
      }
    })
  }

  const onSendOtp = (p: OtpPurpose) => {
    setPurpose(p)
    if (useMsg91Widget) {
      setOtpExpiresIn(300)
      setStep('otp')
      return
    }
    void run(async () => {
      const sent = await sendOtp(phone.trim(), p)
      setOtpExpiresIn(sent.expires_in)
      setStep('otp')
    })
  }

  const onWidgetOtpVerified = (token: string) => {
    setSetupToken(token)
    setOtp('')
    if (purpose === 'reset') {
      setStep('reset-password')
    } else {
      setStep('onboarding')
    }
    clearError()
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

  const backToPhone = () => {
    setOtp('')
    clearError()
    if (step === 'login' || purpose === 'reset') {
      setPhoneIntent('login')
    }
    setStep('phone')
  }

  const goBack = () => {
    clearError()
    if (step === 'login' || step === 'otp') {
      backToPhone()
      return
    }
    if (step === 'onboarding') {
      setStep('otp')
      return
    }
    if (step === 'reset-password') {
      setStep('otp')
    }
  }

  const showBack = step !== 'phone'

  const authTitle =
    step === 'phone'
      ? phoneIntent === 'login'
        ? 'Log in'
        : 'Register'
      : step === 'login'
        ? 'Log in'
        : step === 'otp'
          ? purpose === 'reset'
            ? 'Verify to reset password'
            : 'Verify your number'
          : step === 'onboarding'
            ? 'Finish registration'
            : 'Choose a new password'

  const progressFlow = resolveProgressFlow(step, phoneIntent, purpose)
  const passwordsMatch =
    password.length >= 8 && confirmPassword.length >= 8 && password === confirmPassword

  const switchToRegister = () => {
    setPhoneIntent('register')
    clearError()
    setStep('phone')
  }

  const switchToLogin = () => {
    setPhoneIntent('login')
    clearError()
    setStep('phone')
  }

  return (
    <div className="auth-shell">
      <div className="auth-card" key={step}>
        {showBack ? (
          <button type="button" className="auth-back" onClick={goBack} aria-label="Go back">
            <AuthBackIcon />
          </button>
        ) : null}
        <header className="auth-header">
          <p className="auth-brand">Gitabhyas</p>
          <h1 className="auth-title">{authTitle}</h1>
          {step === 'phone' ? (
            <p className="auth-subtitle">
              {phoneIntent === 'login'
                ? 'Enter the mobile number on your account.'
                : 'Enter your mobile number. We will send a verification code.'}
            </p>
          ) : null}
          {step === 'login' ? (
            <p className="auth-subtitle">
              Password for <strong className="auth-phone">{phone}</strong>
            </p>
          ) : null}
          {step === 'otp' ? (
            <p className="auth-subtitle">
              {purpose === 'reset' ? (
                <>Code sent to reset password for <strong className="auth-phone">{phone}</strong></>
              ) : (
                <>
                  Enter the 6-digit code sent to <strong className="auth-phone">{phone}</strong>
                  {otpExpiresIn ? ` (about ${Math.round(otpExpiresIn / 60)} min)` : ''}
                </>
              )}
            </p>
          ) : null}
          {step === 'onboarding' ? (
            <p className="auth-subtitle">Profile and password — last step of registration.</p>
          ) : null}
          {step === 'reset-password' ? (
            <p className="auth-subtitle">Choose a new password for your account.</p>
          ) : null}
        </header>

        {progressFlow ? (
          <div className="auth-progress" aria-label={progressAriaLabel(progressFlow)}>
            {Array.from({ length: progressStepCount(progressFlow) }, (_, i) => (
              <span
                key={i}
                className={
                  i <= progressActiveIndex(progressFlow, step)
                    ? 'auth-progress-dot auth-progress-dot--on'
                    : 'auth-progress-dot'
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
                {phoneIntent === 'login' ? 'Continue to log in' : 'Send verification code'}
              </button>
              <p className="auth-alt">
                {phoneIntent === 'register' ? (
                  <>
                    Already have an account?{' '}
                    <button type="button" className="auth-alt-link" onClick={switchToLogin}>
                      Log in
                    </button>
                  </>
                ) : (
                  <>
                    No account yet?{' '}
                    <button type="button" className="auth-alt-link" onClick={switchToRegister}>
                      Register
                    </button>
                  </>
                )}
              </p>
            </form>
          ) : null}

          {step === 'otp' && useMsg91Widget ? (
            <Msg91OtpStep
              key={`${phone}-${purpose}`}
              phone={phone}
              purpose={purpose}
              onVerified={onWidgetOtpVerified}
            />
          ) : null}

          {step === 'otp' && !useMsg91Widget ? (
            <form className="auth-form" onSubmit={onVerifyOtp}>
              <div className="auth-otp-section">
                <p className="auth-field-title">Verification code</p>
                <OtpBoxes value={otp} onChange={setOtp} disabled={busy} />
              </div>
              <button
                type="submit"
                className="auth-btn auth-btn--primary"
                disabled={busy || otp.trim().length < OTP_DIGIT_COUNT}
              >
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
            </form>
          ) : null}

          {step === 'login' ? (
            <form className="auth-form" onSubmit={onLogin}>
              <PasswordField
                label="Password"
                value={password}
                onChange={setPassword}
                autoComplete="current-password"
              />
              <button type="submit" className="auth-btn auth-btn--primary" disabled={busy}>
                Log in
              </button>
              <p className="auth-alt">
                <button
                  type="button"
                  className="auth-alt-link"
                  onClick={() => {
                    setPurpose('reset')
                    void run(async () => {
                      setPurpose('reset')
                      if (useMsg91Widget) {
                        setOtpExpiresIn(300)
                        setStep('otp')
                      } else {
                        await sendOtp(phone.trim(), 'reset')
                        setOtpExpiresIn(300)
                        setStep('otp')
                      }
                    })
                  }}
                >
                  Forgot password?
                </button>
              </p>
              <p className="auth-alt">
                No account yet?{' '}
                <button type="button" className="auth-alt-link" onClick={switchToRegister}>
                  Register
                </button>
              </p>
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
                Complete registration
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