import { apiFetch } from './http'

export type AuthStatus = 'needs_signup' | 'needs_onboarding' | 'needs_login'
export type OtpPurpose = 'signup' | 'reset'

export type TokenPair = {
  access_token: string
  refresh_token: string
}

export async function fetchAuthStatus(phone: string) {
  return apiFetch<{ status: AuthStatus }>('/auth/status', {
    method: 'POST',
    body: JSON.stringify({ phone }),
  })
}

export async function sendOtp(phone: string, purpose: OtpPurpose) {
  return apiFetch<{ ok: boolean; expires_in: number; resend_after: number }>('/auth/send-otp', {
    method: 'POST',
    body: JSON.stringify({ phone, purpose }),
  })
}

export async function verifyOtp(phone: string, purpose: OtpPurpose, code: string) {
  return apiFetch<{ setup_token: string; user_id: string }>('/auth/verify-otp', {
    method: 'POST',
    body: JSON.stringify({ phone, purpose, code }),
  })
}

/** After MSG91 widget verifyOtp + server verifyAccessToken on our API. */
export async function verifyWidgetOtp(phone: string, purpose: OtpPurpose, accessToken: string) {
  return apiFetch<{ setup_token: string; user_id: string }>('/auth/verify-widget-otp', {
    method: 'POST',
    body: JSON.stringify({ phone, purpose, access_token: accessToken }),
  })
}

export async function completeOnboarding(body: {
  setup_token: string
  password: string
  confirm_password: string
  name: string
  dob: string
  state: string
  device_id: string
}) {
  return apiFetch<TokenPair & { ok: boolean }>('/auth/complete-onboarding', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export async function resetPassword(body: {
  setup_token: string
  password: string
  confirm_password: string
}) {
  return apiFetch<{ ok: boolean }>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export async function login(phone: string, password: string, device_id: string) {
  return apiFetch<TokenPair & { ok: boolean }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ phone, password, device_id }),
  })
}

/** Uses httpOnly refresh cookie when set; optional body for legacy clients only. */
export async function refreshSession(refreshToken?: string) {
  return apiFetch<TokenPair & { ok: boolean }>('/auth/refresh', {
    method: 'POST',
    body: JSON.stringify(refreshToken ? { refresh_token: refreshToken } : {}),
  })
}

/** Clears httpOnly refresh cookie on the server when credentials are sent. */
export async function logout(refreshToken?: string) {
  return apiFetch<{ ok: boolean }>('/auth/logout', {
    method: 'POST',
    body: JSON.stringify(refreshToken ? { refresh_token: refreshToken } : {}),
  })
}

/** Returns 200 only if this access token’s session is still active (one-device kick). */
export async function checkSession(accessToken: string) {
  return apiFetch<{ ok: boolean }>('/auth/session', {
    method: 'GET',
    accessToken,
  })
}