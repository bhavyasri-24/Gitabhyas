import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react'

const DEFAULT_OTP_LENGTH = 6

type Props = {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  length?: number
}

function clampLength(length: number | undefined): number {
  const n = length ?? DEFAULT_OTP_LENGTH
  return Math.max(4, Math.min(9, n))
}

export function OtpBoxes({ value, onChange, disabled, length }: Props) {
  const otpLength = clampLength(length)
  const refs = useRef<(HTMLInputElement | null)[]>([])

  const digitsOnly = (raw: string) => raw.replace(/\D/g, '').slice(0, otpLength)

  const code = digitsOnly(value)

  const focusAt = (index: number) => {
    const i = Math.max(0, Math.min(index, otpLength - 1))
    refs.current[i]?.focus()
    refs.current[i]?.select()
  }

  const applyCode = (next: string) => {
    const normalized = digitsOnly(next)
    onChange(normalized)
    if (normalized.length < otpLength) {
      focusAt(normalized.length)
    }
  }

  const onPaste = (ev: ClipboardEvent<HTMLInputElement>) => {
    ev.preventDefault()
    applyCode(ev.clipboardData.getData('text'))
  }

  const onKeyDown = (index: number, ev: KeyboardEvent<HTMLInputElement>) => {
    if (ev.key === 'Backspace' && !code[index] && index > 0) {
      ev.preventDefault()
      const chars = code.split('')
      chars.splice(index - 1, 1)
      onChange(chars.join(''))
      focusAt(index - 1)
    }
    if (ev.key === 'ArrowLeft' && index > 0) {
      ev.preventDefault()
      focusAt(index - 1)
    }
    if (ev.key === 'ArrowRight' && index < otpLength - 1) {
      ev.preventDefault()
      focusAt(index + 1)
    }
  }

  const onDigitChange = (index: number, raw: string) => {
    const digits = digitsOnly(raw)
    if (digits.length === 0) {
      const chars = code.split('')
      chars.splice(index, 1)
      onChange(chars.join(''))
      return
    }
    if (digits.length > 1) {
      applyCode(digits)
      return
    }
    const chars = code.split('')
    while (chars.length < index) chars.push('')
    chars[index] = digits[0]!
    const next = chars.join('').slice(0, otpLength)
    onChange(next)
    if (index < otpLength - 1) {
      focusAt(index + 1)
    }
  }

  return (
    <div
      className="auth-otp"
      role="group"
      aria-label={`Verification code, ${otpLength} digits`}
    >
      {Array.from({ length: otpLength }, (_, index) => (
        <input
          key={index}
          ref={(el) => {
            refs.current[index] = el
          }}
          className="auth-otp-box"
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          aria-label={`Digit ${index + 1} of ${otpLength}`}
          maxLength={otpLength}
          disabled={disabled}
          value={code[index] ?? ''}
          onChange={(ev) => onDigitChange(index, ev.target.value)}
          onKeyDown={(ev) => onKeyDown(index, ev)}
          onPaste={onPaste}
          onFocus={(ev) => ev.target.select()}
        />
      ))}
    </div>
  )
}

export const OTP_DIGIT_COUNT = DEFAULT_OTP_LENGTH