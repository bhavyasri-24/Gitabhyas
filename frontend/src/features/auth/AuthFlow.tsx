import { useEffect, useState, type FormEvent } from 'react'
import { ApiError } from '../../api/http'
import {
  completeOnboarding,
  fetchAuthStatus,
  login,
  resetPassword,
  type OtpPurpose,
} from '../../api/auth'
import { getDeviceId } from '../../lib/deviceId'
import { useAuth } from './AuthContext'
import { INDIAN_STATES_AND_UTS } from './indianStates'
import { OtpStep } from './OtpStep'
import { PASSWORD_MIN_LENGTH, PasswordField } from './PasswordField'
import { navigate } from '../../lib/navigate'
import { pathAfterAuth, setPlansAfterAuth } from '../../lib/checkoutIntent'
import { BackChevron } from '../../components/BackChevron'
import { LoadingScreen } from '../../components/LoadingScreen'
import '../../components/LoadingScreen.css'
import './Auth.css'

type Step = 'phone' | 'otp' | 'login' | 'onboarding' | 'reset-password'
type PhoneIntent = 'register' | 'login'

type ProgressFlow = 'register' | 'login' | 'reset'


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

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('next') === 'plans') {
      setPlansAfterAuth()
    }
  }, [])
  const [step, setStep] = useState<Step>('phone')
  const [phoneIntent, setPhoneIntent] = useState<PhoneIntent>('login')
  const [phone, setPhone] = useState('')
  const [purpose, setPurpose] = useState<OtpPurpose>('signup')
  const [setupToken, setSetupToken] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [name, setName] = useState('')
  const [dob, setDob] = useState('')
  const [stateRegion, setStateRegion] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [confirmPasswordError, setConfirmPasswordError] = useState<string | null>(null)
  const clearError = () => setError(null)

  const validatePassword = (value: string): string | null => {
    if (!value.trim()) return 'Please enter your password.'
    if (value.length < PASSWORD_MIN_LENGTH) {
      return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`
    }
    return null
  }

  const validateConfirm = (value: string, primary: string): string | null => {
    const base = validatePassword(value)
    if (base) return 'Please re-enter your password.'
    if (value !== primary) return 'The two passwords do not match.'
    return null
  }

  const clearPasswordFields = () => {
    setPassword('')
    setConfirmPassword('')
    setPasswordError(null)
    setConfirmPasswordError(null)
  }

  const clearProfileFields = () => {
    setName('')
    setDob('')
    setStateRegion('')
  }

  /** Passwords, profile, setup ticket — wipe when identity or flow changes. */
  const clearSensitiveFields = () => {
    clearPasswordFields()
    clearProfileFields()
    setSetupToken('')
  }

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
      if (phoneIntent === 'login') {
        if (status === 'needs_login') {
          clearPasswordFields()
          setStep('login')
          return
        }
        if (status === 'needs_onboarding') {
          clearSensitiveFields()
          setPurpose('signup')
          setStep('otp')
          return
        }
        setError('No account for this number. Register instead.')
        return
      }
      if (status === 'needs_login') {
        setError('This number is already registered. Use Log in.')
        return
      }
      clearSensitiveFields()
      setPurpose('signup')
      setStep('otp')
    })
  }

  const onOtpVerified = (token: string) => {
    clearPasswordFields()
    clearProfileFields()
    setSetupToken(token)
    if (purpose === 'reset') {
      setStep('reset-password')
    } else {
      setStep('onboarding')
    }
    clearError()
  }

  const onLogin = (e: FormEvent) => {
    e.preventDefault()
    clearError()
    const pwErr = !password.trim() ? 'Please enter your password.' : null
    setPasswordError(pwErr)
    if (pwErr) return
    setBusy(true)
    void (async () => {
      try {
        const tokens = await login(phone.trim(), password, getDeviceId())
        clearPasswordFields()
        setSession(tokens.access_token)
        navigate(pathAfterAuth())
      } catch (e) {
        clearPasswordFields()
        setError(e instanceof ApiError ? e.message : 'Something went wrong.')
      } finally {
        setBusy(false)
      }
    })()
  }

  const onCompleteOnboarding = (e: FormEvent) => {
    e.preventDefault()
    const pwErr = validatePassword(password)
    const confErr = validateConfirm(confirmPassword, password)
    setPasswordError(pwErr)
    setConfirmPasswordError(confErr)
    if (pwErr || confErr) return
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
      setSession(tokens.access_token)
      navigate(pathAfterAuth())
    })
  }

  const onResetPassword = (e: FormEvent) => {
    e.preventDefault()
    const pwErr = validatePassword(password)
    const confErr = validateConfirm(confirmPassword, password)
    setPasswordError(pwErr)
    setConfirmPasswordError(confErr)
    if (pwErr || confErr) return
    void run(async () => {
      await resetPassword({
        setup_token: setupToken,
        password,
        confirm_password: confirmPassword,
      })
      clearSensitiveFields()
      setPurpose('signup')
      setPhoneIntent('login')
      setStep('login')
      setError(null)
    })
  }

  const backToPhone = () => {
    clearError()
    clearSensitiveFields()
    if (step === 'login' || purpose === 'reset') {
      setPhoneIntent('login')
    }
    setStep('phone')
  }

  const goBack = () => {
    clearError()
    if (step === 'phone') {
      navigate('/')
      return
    }
    if (step === 'login' || step === 'otp') {
      backToPhone()
      return
    }
    if (step === 'onboarding') {
      clearSensitiveFields()
      setStep('otp')
      return
    }
    if (step === 'reset-password') {
      clearPasswordFields()
      setSetupToken('')
      setStep('otp')
    }
  }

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
  const switchToRegister = () => {
    setPhoneIntent('register')
    setPurpose('signup')
    clearError()
    clearSensitiveFields()
    setStep('phone')
  }

  const switchToLogin = () => {
    setPhoneIntent('login')
    clearError()
    clearSensitiveFields()
    setStep('phone')
  }

  return (
    <div className="auth-shell">
      <div className="auth-card" key={step}>
        <button
          type="button"
          className="auth-back"
          onClick={goBack}
          aria-label={step === 'phone' ? 'Back to home' : 'Go back'}
        >
          <BackChevron />
        </button>
        <header className="auth-header">
          <p className="auth-brand">Gitabhyas</p>
          <h1 className="auth-title">{authTitle}</h1>
          {step === 'phone' ? (
            <p className="auth-subtitle">
              {phoneIntent === 'login'
                ? 'Enter the mobile number you use for Gitabhyas.'
                : 'New here? Enter your mobile number. We will send a one-time code.'}
            </p>
          ) : null}
          {step === 'login' ? (
            <p className="auth-subtitle">
              Password for <strong className="auth-phone">{phone}</strong>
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

        {busy && step !== 'otp' ? (
          <div className="loading-overlay" role="status" aria-live="polite" aria-busy="true">
            <LoadingScreen embedded message="Please wait…" />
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
                Mobile number
                <input
                  className="auth-input"
                  type="tel"
                  inputMode="tel"
                  autoComplete={phoneIntent === 'login' ? 'username' : 'tel'}
                  placeholder="Enter your phone number"
                  value={phone}
                  onChange={(ev) => {
                    setPhone(ev.target.value)
                    clearError()
                    clearSensitiveFields()
                  }}
                  required
                />
              </label>
              <button type="submit" className="auth-btn auth-btn--primary" disabled={busy}>
                {phoneIntent === 'login' ? 'Continue to log in' : 'Send verification code'}
              </button>
              <p className="auth-alt">
                {phoneIntent === 'login' ? (
                  <>
                    First time here?{' '}
                    <button type="button" className="auth-alt-link" onClick={switchToRegister}>
                      Create an account
                    </button>
                  </>
                ) : (
                  <>
                    Already registered?{' '}
                    <button type="button" className="auth-alt-link" onClick={switchToLogin}>
                      Log in
                    </button>
                  </>
                )}
              </p>
            </form>
          ) : null}

          {step === 'otp' ? (
            <OtpStep
              key={`${phone}-${purpose}`}
              phone={phone}
              purpose={purpose}
              onVerified={onOtpVerified}
            />
          ) : null}

          {step === 'login' ? (
            <form key={`login-${phone}`} className="auth-form" onSubmit={onLogin}>
              <PasswordField
                label="Password"
                value={password}
                onChange={(v) => {
                  setPassword(v)
                  setPasswordError(null)
                }}
                placeholder="Enter your password"
                error={passwordError}
                autoComplete="current-password"
                inputName="gitabhyas-login-password"
                minLength={1}
                hint="Use the password you created when you registered."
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
                      clearPasswordFields()
                      setStep('otp')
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
            <form key={`onboarding-${phone}`} className="auth-form" onSubmit={onCompleteOnboarding}>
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
                label="Create password"
                value={password}
                onChange={(v) => {
                  setPassword(v)
                  setPasswordError(null)
                }}
                placeholder="Enter password (8 letters or more)"
                error={passwordError}
                autoComplete="new-password"
                inputName="gitabhyas-register-password"
              />
              <PasswordField
                label="Re-enter password"
                value={confirmPassword}
                onChange={(v) => {
                  setConfirmPassword(v)
                  setConfirmPasswordError(null)
                }}
                placeholder="Type the same password again"
                error={confirmPasswordError}
                autoComplete="new-password"
                inputName="gitabhyas-register-password-confirm"
                matchWith={password}
                showMatchTick
              />
              <button
                type="submit"
                className="auth-btn auth-btn--primary"
                disabled={busy}
              >
                Complete registration
              </button>
            </form>
          ) : null}

          {step === 'reset-password' ? (
            <form key={`reset-${phone}`} className="auth-form" onSubmit={onResetPassword}>
              <PasswordField
                label="New password"
                value={password}
                onChange={(v) => {
                  setPassword(v)
                  setPasswordError(null)
                }}
                placeholder="Enter new password (8 letters or more)"
                error={passwordError}
                autoComplete="new-password"
                inputName="gitabhyas-reset-password"
              />
              <PasswordField
                label="Re-enter new password"
                value={confirmPassword}
                onChange={(v) => {
                  setConfirmPassword(v)
                  setConfirmPasswordError(null)
                }}
                placeholder="Type the same password again"
                error={confirmPasswordError}
                autoComplete="new-password"
                inputName="gitabhyas-reset-password-confirm"
                matchWith={password}
                showMatchTick
              />
              <button
                type="submit"
                className="auth-btn auth-btn--primary"
                disabled={busy}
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