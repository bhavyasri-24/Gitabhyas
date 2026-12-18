import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import type { OtpPurpose } from '../../api/auth'
import { verifyWidgetOtp } from '../../api/auth'
import { ApiError } from '../../api/http'
import { toMsg91Identifier } from '../../lib/msg91Phone'
import { OtpBoxes } from './OtpBoxes'
import {
  extractWidgetAccessToken,
  getMsg91TokenAuth,
  getMsg91WidgetId,
  msg91ErrorMessage,
  msg91Log,
} from './msg91/config'
import {
  initMsg91WidgetCustom,
  isMsg91CaptchaRequired,
  isMsg91CaptchaSolved,
  isMsg91WidgetReady,
} from './msg91/loadOtpProvider'
import './Auth.css'

const CAPTCHA_ID = 'msg91-captcha'

type Props = {
  phone: string
  purpose: OtpPurpose
  onVerified: (setupToken: string) => void
}

function readOtpLength(): number {
  try {
    const data = window.getWidgetData?.()
    if (data && typeof data === 'object') {
      const o = data as Record<string, unknown>
      const len = o.otp_length ?? o.otpLength ?? o.length
      if (typeof len === 'number' && len >= 4 && len <= 9) return len
      if (typeof len === 'string' && /^\d+$/.test(len)) return Number(len)
    }
  } catch {
    /* ignore */
  }
  return 6
}

function readResendSeconds(): number {
  try {
    const data = window.getWidgetData?.()
    if (data && typeof data === 'object') {
      const o = data as Record<string, unknown>
      const t = o.resend_timer ?? o.resendTimer ?? o.retry_time
      if (typeof t === 'number' && t > 0) return t
    }
  } catch {
    /* ignore */
  }
  return 60
}

export function Msg91OtpStep({ phone, purpose, onVerified }: Props) {
  const [otp, setOtp] = useState('')
  const [otpLength, setOtpLength] = useState(6)
  const [widgetLoading, setWidgetLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [resendSeconds, setResendSeconds] = useState(0)
  const [expired, setExpired] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [captchaPending, setCaptchaPending] = useState(false)
  const [codeSent, setCodeSent] = useState(false)
  const sentRef = useRef(false)
  const identifierRef = useRef('')

  const clearError = () => setError(null)

  const sendCode = useCallback(() => {
    if (!isMsg91WidgetReady()) {
      sentRef.current = false
      setError('OTP service is still loading. Wait a moment and try again.')
      return
    }
    if (!isMsg91CaptchaSolved()) {
      sentRef.current = false
      setCaptchaPending(true)
      setInfo('Complete the security check above. We will send the code automatically.')
      return
    }
    setCaptchaPending(false)
    setSending(true)
    setExpired(false)
    clearError()
    const id = identifierRef.current
    msg91Log('sendOtp →', id)
    window.sendOtp!(
      id,
      (data) => {
        msg91Log('sendOtp success', data)
        setSending(false)
        setCodeSent(true)
        setInfo(`Code sent to ${phone}. Check your SMS.`)
        setResendSeconds(readResendSeconds())
        setOtpLength(readOtpLength())
      },
      (fail) => {
        msg91Log('sendOtp failure', fail)
        setSending(false)
        sentRef.current = false
        setError(msg91ErrorMessage(fail))
      },
    )
  }, [phone])

  useEffect(() => {
    let cancelled = false
    identifierRef.current = toMsg91Identifier(phone)
    sentRef.current = false
    setCodeSent(false)
    setInfo(null)
    setCaptchaPending(false)

    void (async () => {
      try {
        await initMsg91WidgetCustom({
          config: {
            widgetId: getMsg91WidgetId(),
            tokenAuth: getMsg91TokenAuth(),
            captchaRenderId: CAPTCHA_ID,
          },
          onWidgetFailure: (err) => {
            if (!cancelled) {
              setError(msg91ErrorMessage(err))
            }
          },
        })
        if (cancelled) return
        setOtpLength(readOtpLength())
        setWidgetLoading(false)
        if (isMsg91CaptchaRequired() && !isMsg91CaptchaSolved()) {
          setCaptchaPending(true)
          setInfo(
            'Complete the security check above (MSG91 captcha). Turn captcha off in the MSG91 widget settings for easier testing.',
          )
        }
      } catch (e) {
        msg91Log('init failed', e)
        if (!cancelled) {
          setWidgetLoading(false)
          setError(e instanceof Error ? e.message : 'Could not load OTP verification.')
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [phone])

  useEffect(() => {
    if (widgetLoading) return
    const tick = () => {
      const needCaptcha = isMsg91CaptchaRequired() && !isMsg91CaptchaSolved()
      setCaptchaPending(needCaptcha)
      if (needCaptcha) {
        setInfo(
          'Complete the security check above (MSG91 captcha). We send the code once it is done.',
        )
      } else if (!codeSent && !sending && !error) {
        setInfo((prev) =>
          prev?.includes('security check') ? 'Captcha done. Sending code…' : prev,
        )
      }
    }
    tick()
    const poll = window.setInterval(tick, 500)
    return () => window.clearInterval(poll)
  }, [widgetLoading, codeSent, sending, error])

  useEffect(() => {
    if (widgetLoading || sentRef.current) return
    const trySend = () => {
      if (sentRef.current) return true
      if (!isMsg91WidgetReady()) return false
      if (!isMsg91CaptchaSolved()) return false
      sentRef.current = true
      sendCode()
      return true
    }
    if (trySend()) return
    const poll = window.setInterval(() => {
      if (trySend()) window.clearInterval(poll)
    }, 400)
    return () => window.clearInterval(poll)
  }, [widgetLoading, sendCode])

  useEffect(() => {
    if (resendSeconds <= 0) return
    const t = window.setInterval(() => {
      setResendSeconds((s) => {
        if (s <= 1) return 0
        return s - 1
      })
    }, 1000)
    return () => window.clearInterval(t)
  }, [resendSeconds])

  const onVerify = (e: FormEvent) => {
    e.preventDefault()
    if (!window.verifyOtp) {
      setError('OTP service is not ready.')
      return
    }
    if (!isMsg91CaptchaSolved()) {
      setError('Complete the security check first.')
      return
    }
    setVerifying(true)
    clearError()
    msg91Log('verifyOtp', { length: otp.length })
    window.verifyOtp(
      otp,
      (data) => {
        msg91Log('verifyOtp success', data)
        void (async () => {
          const accessToken = extractWidgetAccessToken(data)
          if (!accessToken) {
            setVerifying(false)
            setError('Verification succeeded but no access token was returned.')
            msg91Log('missing access token in verify response', data)
            return
          }
          try {
            msg91Log('POST verify-widget-otp')
            const res = await verifyWidgetOtp(phone.trim(), purpose, accessToken)
            onVerified(res.setup_token)
          } catch (err) {
            setVerifying(false)
            msg91Log('verify-widget-otp failed', err)
            setError(err instanceof ApiError ? err.message : 'Server verification failed.')
          }
        })()
      },
      (fail) => {
        msg91Log('verifyOtp failure', fail)
        setVerifying(false)
        const msg = msg91ErrorMessage(fail)
        setError(msg)
        if (/expir/i.test(msg)) setExpired(true)
      },
    )
  }

  const onResend = () => {
    if (resendSeconds > 0 || sending) return
    setOtp('')
    setCodeSent(false)
    sentRef.current = false
    sendCode()
  }

  const busy = widgetLoading || sending || verifying

  return (
    <form className="auth-form" onSubmit={onVerify}>
      <div id={CAPTCHA_ID} className="msg91-captcha" aria-label="Verification captcha" />
      {widgetLoading ? (
        <p className="auth-hint" role="status">
          Loading verification…
        </p>
      ) : null}
      {!widgetLoading && captchaPending ? (
        <p className="auth-hint" role="status">
          Waiting for security check — complete the captcha above to receive SMS.
        </p>
      ) : null}
      {info && !error ? (
        <p className="auth-hint" role="status">
          {info}
        </p>
      ) : null}
      {error ? (
        <p className="auth-error" role="alert">
          {error}
        </p>
      ) : null}
      {expired ? (
        <p className="auth-hint">This code may have expired. Request a new one below.</p>
      ) : null}
      <div className="auth-otp-section">
        <p className="auth-field-title">Verification code</p>
        <OtpBoxes value={otp} onChange={setOtp} disabled={busy} length={otpLength} />
      </div>
      <button
        type="submit"
        className="auth-btn auth-btn--primary"
        disabled={busy || otp.trim().length < otpLength}
      >
        {verifying ? 'Verifying…' : 'Verify'}
      </button>
      <button
        type="button"
        className="auth-btn auth-btn--ghost"
        disabled={busy || resendSeconds > 0}
        onClick={onResend}
      >
        {sending
          ? 'Sending…'
          : resendSeconds > 0
            ? `Resend code (${resendSeconds}s)`
            : 'Resend code'}
      </button>
    </form>
  )
}