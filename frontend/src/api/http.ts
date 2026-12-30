import { getApiBaseUrl } from './config'
import { refreshAccessTokenIfPossible } from './authRefreshCoordinator'

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

/** Auth routes that must not trigger refresh-and-retry (avoid loops on failed login/refresh). */
const NO_AUTH_REFRESH_PREFIXES = ['/auth/refresh', '/auth/login', '/auth/logout', '/auth/status', '/auth/send-otp']

type ApiFetchOptions = RequestInit & {
  accessToken?: string | null
  /** Internal: second attempt after session refresh. */
  _authRetry?: boolean
}

function shouldTrySessionRefresh(
  path: string,
  status: number,
  accessToken: string | null | undefined,
  authRetry: boolean,
): boolean {
  if (authRetry) return false
  if (!accessToken) return false
  if (status !== 401 && status !== 403) return false
  return !NO_AUTH_REFRESH_PREFIXES.some((prefix) => path.startsWith(prefix))
}

async function parseErrorResponse(res: Response): Promise<string> {
  let detail = res.statusText
  try {
    const data = (await res.json()) as {
      detail?: string | { message?: string; code?: string } | { msg?: string }[]
    }
    if (typeof data.detail === 'string') detail = data.detail
    else if (
      typeof data.detail === 'object' &&
      data.detail !== null &&
      !Array.isArray(data.detail) &&
      typeof data.detail.message === 'string'
    ) {
      detail = data.detail.message
    } else if (Array.isArray(data.detail) && data.detail[0]?.msg) detail = data.detail[0].msg
  } catch {
    /* ignore */
  }
  return detail || `HTTP ${res.status}`
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const base = getApiBaseUrl()
  if (!base) {
    throw new ApiError('VITE_API_URL is not set', 0)
  }

  const { accessToken, headers: initHeaders, _authRetry = false, ...rest } = options
  const headers = new Headers(initHeaders)
  if (!headers.has('Content-Type') && rest.body) {
    headers.set('Content-Type', 'application/json')
  }
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`)
  }

  const res = await fetch(`${base}${path}`, {
    credentials: 'include',
    ...rest,
    headers,
  })

  if (!res.ok) {
    if (shouldTrySessionRefresh(path, res.status, accessToken, _authRetry)) {
      const newToken = await refreshAccessTokenIfPossible()
      if (newToken) {
        return apiFetch<T>(path, {
          ...options,
          accessToken: newToken,
          _authRetry: true,
        })
      }
    }
    const detail = await parseErrorResponse(res)
    throw new ApiError(detail, res.status)
  }

  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}