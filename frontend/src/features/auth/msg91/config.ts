function envFlag(name: string): boolean {
  const v = import.meta.env[name]
  return typeof v === 'string' && v.trim().toLowerCase() === 'true'
}

/**
 * Real SMS via MSG91 widget. Flip one build/runtime flag:
 * `VITE_LIVE_OTP=true` (alias: `VITE_MSG91_OTP_ENABLED`).
 * When false, OTP UI uses local `/auth/send-otp` + log.
 */
export function isMsg91OtpEnabled(): boolean {
  return envFlag('VITE_LIVE_OTP') || envFlag('VITE_MSG91_OTP_ENABLED')
}

export function isMsg91WidgetConfigured(): boolean {
  const widgetId = import.meta.env.VITE_MSG91_WIDGET_ID?.trim()
  const tokenAuth = import.meta.env.VITE_MSG91_TOKEN_AUTH?.trim()
  return Boolean(widgetId && tokenAuth)
}

export function getMsg91WidgetId(): string {
  return import.meta.env.VITE_MSG91_WIDGET_ID?.trim() ?? ''
}

export function getMsg91TokenAuth(): string {
  return import.meta.env.VITE_MSG91_TOKEN_AUTH?.trim() ?? ''
}

/** Extra console logs (defaults on in Vite dev). Set VITE_MSG91_DEBUG=false to quiet. */
export function isMsg91Debug(): boolean {
  const flag = import.meta.env.VITE_MSG91_DEBUG?.trim().toLowerCase()
  if (flag === 'false') return false
  if (flag === 'true') return true
  return import.meta.env.DEV
}

const SENSITIVE_KEYS = new Set(['message', 'access_token', 'token', 'access-token', 'tokenAuth'])

function redactForLog(value: unknown): unknown {
  if (value === null || value === undefined) return value
  if (typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map(redactForLog)
  const out: Record<string, unknown> = {}
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEYS.has(key) && typeof raw === 'string' && raw.length > 0) {
      out[key] = '[redacted]'
    } else {
      out[key] = redactForLog(raw)
    }
  }
  return out
}

export function msg91Log(...args: unknown[]) {
  if (!isMsg91Debug()) return
  console.info('[Gitabhyas MSG91]', ...args.map(redactForLog))
}

export function extractWidgetAccessToken(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null
  const record = data as Record<string, unknown>
  if (typeof record.message === 'string' && record.message.length > 10) {
    return record.message
  }
  if (typeof record.access_token === 'string') return record.access_token
  if (typeof record.token === 'string') return record.token
  return null
}

export function msg91ErrorMessage(error: unknown): string {
  if (!error) return 'Something went wrong.'
  if (typeof error === 'string') return error
  if (typeof error === 'object' && error !== null) {
    const o = error as Record<string, unknown>
    if (typeof o.message === 'string' && o.message) return o.message
    if (typeof o.reason === 'string' && o.reason) return o.reason
    if (typeof o.error === 'string' && o.error) return o.error
    try {
      const text = JSON.stringify(error)
      if (text && text !== '{}') return text
    } catch {
      /* ignore */
    }
  }
  return 'Something went wrong.'
}