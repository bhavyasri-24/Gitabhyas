import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { ApiError } from '../../api/http'
import { checkSession, logout as apiLogout, refreshSession } from '../../api/auth'
import { isAuthEnabled } from '../../api/config'
import { clearLegacyBrowserAuthStorage } from './authSession'

type AuthContextValue = {
  accessToken: string | null
  isReady: boolean
  authRequired: boolean
  /** Bumps on logout / session kick so AuthFlow remounts with clean state. */
  authFlowEpoch: number
  /** Access token in memory only; refresh lives in httpOnly cookie (set by API). */
  setSession: (access: string) => void
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const authRequired = isAuthEnabled()
  const [accessToken, setAccessToken] = useState<string | null>(null)
  const [isReady, setIsReady] = useState(!authRequired)
  const [authFlowEpoch, setAuthFlowEpoch] = useState(0)

  const bumpAuthFlow = useCallback(() => {
    setAuthFlowEpoch((n) => n + 1)
  }, [])

  useEffect(() => {
    clearLegacyBrowserAuthStorage()
  }, [])

  /** Restore session via httpOnly refresh cookie — no tokens in browser storage. */
  useEffect(() => {
    if (!authRequired) return

    let cancelled = false
    void refreshSession()
      .then((t) => {
        if (!cancelled) {
          setAccessToken(t.access_token)
          setIsReady(true)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAccessToken(null)
          setIsReady(true)
        }
      })

    return () => {
      cancelled = true
    }
  }, [authRequired])

  const signOut = useCallback(async () => {
    try {
      await apiLogout()
    } catch {
      /* still clear local session */
    }
    setAccessToken(null)
    bumpAuthFlow()
  }, [bumpAuthFlow])

  /** Re-check when another device logs in (one active session). */
  useEffect(() => {
    if (!authRequired || !accessToken) return

    const shouldTryRefresh = (err: unknown) => {
      if (err instanceof ApiError) {
        if (err.status === 0) return false
        return err.status === 401 || err.status === 403
      }
      return false
    }

    const verify = async () => {
      try {
        await checkSession(accessToken)
        return
      } catch (err) {
        if (!shouldTryRefresh(err)) return
      }
      try {
        const t = await refreshSession()
        setAccessToken(t.access_token)
      } catch (err) {
        if (!shouldTryRefresh(err)) return
        setAccessToken(null)
        setAuthFlowEpoch((n) => n + 1)
      }
    }

    const onFocus = () => void verify()
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onFocus)
    const interval = window.setInterval(() => void verify(), 10 * 60_000)

    return () => {
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
      window.clearInterval(interval)
    }
  }, [authRequired, accessToken])

  const setSession = useCallback((access: string) => {
    setAccessToken(access)
    setIsReady(true)
  }, [])

  const value = {
    accessToken,
    isReady,
    authRequired,
    authFlowEpoch,
    setSession,
    signOut,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}