import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import type { OtpPurpose } from '../../api/auth'
import { verifyWidgetOtp } from '../../api/auth'
import { ApiError } from '../../api/http'
import { maskPhoneForDisplay, toMsg91Identifier } from '../../lib/msg91Phone'
import { OTP_DIGIT_COUNT } from './OtpBoxes'
import { OtpStepPanel } from './OtpStepPanel'
import {
  extractWidgetAccessToken,
  getMsg91TokenAuth,
  getMsg91WidgetId,
  isMsg91WidgetConfigured,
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
/** MSG91 retry channel: SMS only */
const MSG91_CHANNEL_SMS = '11'

type Props = {
  phone: string
  purpose: OtpPurpose
  onVerified: (setupToken: string) => void
}

function readResendSeconds(): number {
  try {
    const data = window.getWidgetData?.()
    if (data && typeof data === 'object') {
      const o = data as Record<string, unknown>
      const t =
        o.resend_timer ??
        o.resendTimer ??
        o.retry_time ??
        o.resend_after ??
        o.resendAfter
      if (typeof t === 'number' && t > 0) return t
      if (typeof t === 'string' && /^\d+$/.test(t)) return Number(t)
    }
  } catch {
    /* ignore */
  }
  return 10
}

export function Msg91OtpStep({ phone, purpose, onVerified }: Props) {
  const [otp, setOtp] = useState('')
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

  const maskedPhone = maskPhoneForDisplay(phone)

  const clearError = () => setError(null)

  const afterSendSuccess = useCallback((data: unknown) => {
    msg91Log('OTP sent success', data)
    setSending(false)
    setCodeSent(true)
    setInfo(`Enter the ${OTP_DIGIT_COUNT}-digit SMS code we sent.`)
    setResendSeconds(readResendSeconds())
  }, [])

  const onSendFail = useCallback((fail: unknown) => {
    msg91Log('OTP send failure', fail)
    setSending(false)
    sentRef.current = false
    setError(msg91ErrorMessage(fail))
  }, [])

  const sendCode = useCallback(() => {
    if (!isMsg91WidgetReady()) {
      sentRef.current = false
      setError('OTP service is still loading. Wait a moment and try again.')
      return
    }
    if (!isMsg91CaptchaSolved()) {
      sentRef.current = false
      setCaptchaPending(true)
      setInfo(null)
      return
    }
    setCaptchaPending(false)
    setSending(true)
    setExpired(false)
    clearError()
    const id = identifierRef.current
    msg91Log('sendOtp →', id)
    window.sendOtp!(id, afterSendSuccess, onSendFail)
  }, [afterSendSuccess, onSendFail])

  const resendVia = useCallback(
    (channel: string | null, label: string) => {
      if (resendSeconds > 0 || sending) return
      if (!isMsg91WidgetReady()) return
      if (!isMsg91CaptchaSolved()) {
        setError('Complete the security check first.')
        return
      }
      setSending(true)
      setExpired(false)
      clearError()
      setOtp('')
      msg91Log('resend via', label, 'channel', channel)

      if (!codeSent || !window.retryOtp) {
        sentRef.current = true
        sendCode()
        return
      }

      window.retryOtp(
        channel,
        (data) => {
          msg91Log('retryOtp success', data)
          afterSendSuccess(data)
        },
        onSendFail,
      )
    },
    [afterSendSuccess, codeSent, onSendFail, resendSeconds, sendCode, sending],
  )

  useEffect(() => {
    let cancelled = false
    identifierRef.current = toMsg91Identifier(phone)
    sentRef.current = false
    setCodeSent(false)
    setInfo(null)
    setCaptchaPending(false)

    if (!isMsg91WidgetConfigured()) {
      setWidgetLoading(false)
      setError('MSG91 is enabled but VITE_MSG91_WIDGET_ID or VITE_MSG91_TOKEN_AUTH is missing.')
      return
    }

    void (async () => {
      try {
        await initMsg91WidgetCustom({
          config: {
            widgetId: getMsg91WidgetId(),
            tokenAuth: getMsg91TokenAuth(),
            captchaRenderId: CAPTCHA_ID,
          },
          onWidgetFailure: (err) => {
            if (!cancelled) setError(msg91ErrorMessage(err))
          },
        })
        if (cancelled) return
        setWidgetLoading(false)
        if (isMsg91CaptchaRequired() && !isMsg91CaptchaSolved()) {
          setCaptchaPending(true)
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
    }
    tick()
    const poll = window.setInterval(tick, 500)
    return () => window.clearInterval(poll)
  }, [widgetLoading])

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
      setResendSeconds((s) => (s <= 1 ? 0 : s - 1))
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
    msg91Log('verifyOtp', { length: otp.length, purpose })
    window.verifyOtp(
      otp,
      (data) => {
        msg91Log('verifyOtp success', data)
        void (async () => {
          const accessToken = extractWidgetAccessToken(data)
          if (!accessToken) {
            setVerifying(false)
            setError('Verification succeeded but no access token was returned.')
            return
          }
          try {
            const res = await verifyWidgetOtp(phone.trim(), purpose, accessToken)
            onVerified(res.setup_token)
          } catch (err) {
            setVerifying(false)
            setError(err instanceof ApiError ? err.message : 'Server verification failed.')
          }
        })()
      },
      (fail) => {
        setVerifying(false)
        const msg = msg91ErrorMessage(fail)
        setError(msg)
        if (/expir/i.test(msg)) setExpired(true)
      },
    )
  }

  const busy = widgetLoading || sending || verifying
  const resendDisabled = busy || resendSeconds > 0

  return (
    <OtpStepPanel
      maskedPhone={maskedPhone}
      purpose={purpose}
      otp={otp}
      onOtpChange={setOtp}
      busy={busy}
      verifying={verifying}
      sending={sending}
      error={error}
      info={info}
      expired={expired}
      resendSeconds={resendSeconds}
      resendDisabled={resendDisabled}
      onResend={() => resendVia(MSG91_CHANNEL_SMS, 'SMS')}
      onSubmit={onVerify}
      captcha={
        <div id={CAPTCHA_ID} className="msg91-captcha" aria-label="Verification captcha" />
      }
      loadingHint={widgetLoading ? 'Loading verification…' : null}
      captchaPending={captchaPending}
      expiredHint="Code expired. Resend below (max 2 resends in MSG91 widget settings)."
    />
  )
}