import { msg91Log } from './config'
import type { Msg91WidgetConfig } from './types'

const SCRIPT_URLS = [
  'https://verify.msg91.com/otp-provider.js',
  'https://verify.phone91.com/otp-provider.js',
]

const METHODS_WAIT_MS = 8_000

let loadPromise: Promise<void> | null = null
let initialized = false

function injectScript(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${url}"]`)
    if (existing) {
      msg91Log('script already present', url)
      resolve()
      return
    }
    const script = document.createElement('script')
    script.src = url
    script.async = true
    script.onload = () => {
      msg91Log('script loaded', url)
      resolve()
    }
    script.onerror = () => reject(new Error(`Failed to load ${url}`))
    document.head.appendChild(script)
  })
}

export function isMsg91WidgetReady(): boolean {
  return typeof window.sendOtp === 'function' && typeof window.verifyOtp === 'function'
}

export function isMsg91CaptchaRequired(): boolean {
  return typeof window.isCaptchaVerified === 'function'
}

export function isMsg91CaptchaSolved(): boolean {
  if (!isMsg91CaptchaRequired()) return true
  try {
    return Boolean(window.isCaptchaVerified?.())
  } catch {
    return false
  }
}

function waitForMsg91Methods(timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const deadline = Date.now() + timeoutMs
    const tick = () => {
      if (isMsg91WidgetReady()) {
        msg91Log('sendOtp / verifyOtp ready')
        resolve()
        return
      }
      if (Date.now() >= deadline) {
        reject(new Error('MSG91 OTP methods did not become available.'))
        return
      }
      window.setTimeout(tick, 75)
    }
    tick()
  })
}

export async function loadMsg91OtpProvider(): Promise<void> {
  if (loadPromise) return loadPromise
  loadPromise = (async () => {
    let lastError: Error | null = null
    for (const url of SCRIPT_URLS) {
      try {
        await injectScript(url)
        if (typeof window.initSendOTP === 'function') return
      } catch (e) {
        lastError = e instanceof Error ? e : new Error(String(e))
        msg91Log('script load failed', url, lastError.message)
      }
    }
    throw lastError ?? new Error('MSG91 OTP script did not load.')
  })()
  return loadPromise
}

export type InitMsg91WidgetOptions = {
  config: Msg91WidgetConfig
  onWidgetFailure?: (error: unknown) => void
}

/**
 * Custom UI (exposeMethods). MSG91 still requires success/failure on init.
 */
export async function initMsg91WidgetCustom(options: InitMsg91WidgetOptions): Promise<void> {
  const { config, onWidgetFailure } = options
  await loadMsg91OtpProvider()

  if (initialized && isMsg91WidgetReady()) {
    msg91Log('widget already initialized')
    return
  }

  if (!window.initSendOTP) {
    throw new Error('MSG91 initSendOTP is not available.')
  }

  msg91Log('initSendOTP', {
    widgetId: config.widgetId,
    captchaRenderId: config.captchaRenderId,
    hasTokenAuth: Boolean(config.tokenAuth),
  })

  try {
    window.initSendOTP({
      ...config,
      exposeMethods: true,
      success: (data) => {
        msg91Log('widget success callback (popup path)', data)
      },
      failure: (error) => {
        msg91Log('widget failure callback', error)
        onWidgetFailure?.(error)
      },
    })
  } catch (error) {
    initialized = false
    msg91Log('initSendOTP threw', error)
    throw error instanceof Error ? error : new Error('MSG91 widget init failed.')
  }

  try {
    await waitForMsg91Methods(METHODS_WAIT_MS)
  } catch (error) {
    initialized = false
    throw error instanceof Error ? error : new Error('MSG91 OTP methods did not become available.')
  }

  const widgetData = window.getWidgetData?.()
  msg91Log('getWidgetData', widgetData)
  msg91Log('captcha required?', isMsg91CaptchaRequired(), 'solved?', isMsg91CaptchaSolved())

  initialized = true
}