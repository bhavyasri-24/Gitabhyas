import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import type { OtpPurpose } from '../../api/auth'
import { sendOtp, verifyOtp } from '../../api/auth'
import { ApiError } from '../../api/http'
import { maskPhoneForDisplay } from '../../lib/msg91Phone'
import { OTP_DIGIT_COUNT } from './OtpBoxes'
import { OtpStepPanel } from './OtpStepPanel'

/** Match MSG91 widget defaults: 10s between resends, 2 resends after the first send. */
const DEFAULT_RESEND_SECONDS = 10
const MAX_OTP_SENDS = 3

type Props = {
  phone: string
  purpose: OtpPurpose
  onVerified: (setupToken: string) => void
}

export function LocalOtpStep({ phone, purpose, onVerified }: Props) {
  const [otp, setOtp] = useState('')
  const [sending, setSending] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [resendSeconds, setResendSeconds] = useState(0)
  const [expired, setExpired] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [codeSent, setCodeSent] = useState(false)
  const [resendsExhausted, setResendsExhausted] = useState(false)
  const sentRef = useRef(false)
  const sendCountRef = useRef(0)

  const maskedPhone = maskPhoneForDisplay(phone)

  const afterSendSuccess = useCallback((resendAfter: number) => {
    setSending(false)
    setCodeSent(true)
    setInfo(`Enter the ${OTP_DIGIT_COUNT}-digit SMS code we sent.`)
    setResendSeconds(resendAfter > 0 ? resendAfter : DEFAULT_RESEND_SECONDS)
    if (sendCountRef.current >= MAX_OTP_SENDS) {
      setResendsExhausted(true)
    }
  }, [])

  const sendCode = useCallback(
    async (isResend: boolean) => {
      if (isResend && sendCountRef.current >= MAX_OTP_SENDS) {
        setError('Maximum resends reached. Wait and try again later.')
        setResendsExhausted(true)
        return
      }
      setSending(true)
      setExpired(false)
      setError(null)
      try {
        const res = await sendOtp(phone.trim(), purpose)
        sendCountRef.current += 1
        sentRef.current = true
        afterSendSuccess(res.resend_after ?? DEFAULT_RESEND_SECONDS)
      } catch (err) {
        setSending(false)
        if (!isResend) {
          sentRef.current = false
        }
        setError(err instanceof ApiError ? err.message : 'Could not send code.')
      }
    },
    [afterSendSuccess, phone, purpose],
  )

  useEffect(() => {
    sendCountRef.current = 0
    sentRef.current = false
    setCodeSent(false)
    setResendsExhausted(false)
    setInfo(null)
    setError(null)
    void sendCode(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only re-send when phone/purpose changes
  }, [phone, purpose])

  useEffect(() => {
    if (resendSeconds <= 0) return
    const t = window.setInterval(() => {
      setResendSeconds((s) => (s <= 1 ? 0 : s - 1))
    }, 1000)
    return () => window.clearInterval(t)
  }, [resendSeconds])

  const onResend = () => {
    if (resendSeconds > 0 || sending || resendsExhausted) return
    setOtp('')
    void sendCode(true)
  }

  const onVerify = (e: FormEvent) => {
    e.preventDefault()
    setVerifying(true)
    setError(null)
    void (async () => {
      try {
        const res = await verifyOtp(phone.trim(), purpose, otp.trim())
        onVerified(res.setup_token)
      } catch (err) {
        setVerifying(false)
        const msg = err instanceof ApiError ? err.message : 'Verification failed.'
        setError(msg)
        if (/expir|invalid/i.test(msg)) setExpired(true)
      }
    })()
  }

  const busy = sending || verifying
  const resendDisabled = busy || resendSeconds > 0 || resendsExhausted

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
      info={codeSent ? info : sending ? 'Sending SMS code…' : info}
      expired={expired}
      resendSeconds={resendSeconds}
      resendDisabled={resendDisabled}
      onResend={onResend}
      onSubmit={onVerify}
      expiredHint="Code expired. Resend below (max 2 resends)."
    />
  )
}