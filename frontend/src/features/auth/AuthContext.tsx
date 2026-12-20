import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { checkSession, logout as apiLogout, refreshSession } from '../../api/auth'
import { isAuthEnabled } from '../../api/config'
import { clearTokens, loadStoredTokens, saveTokens } from './authSession'

type AuthContextValue = {
  accessToken: string | null
  isReady: boolean
  authRequired: boolean
  /** Bumps on logout / session kick so AuthFlow remounts with clean state. */
  authFlowEpoch: number
  setSession: (access: string, refresh: string) => void
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

async function restoreOrValidate(): Promise<string | null> {
  const { access, refresh } = loadStoredTokens()

  if (access) {
    try {
      await checkSession(access)
      return access
    } catch {
      /* access stale — try refresh */
    }
  }

  if (refresh) {
    try {
      const t = await refreshSession(refresh)
      saveTokens(t.access_token, t.refresh_token)
      return t.access_token
    } catch {
      clearTokens()
    }
  } else if (access) {
    clearTokens()
  }

  return null
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const authRequired = isAuthEnabled()
  const [accessToken, setAccessToken] = useState<string | null>(null)
  const [isReady, setIsReady] = useState(!authRequired)
  const [authFlowEpoch, setAuthFlowEpoch] = useState(0)

  const bumpAuthFlow = useCallback(() => {
    setAuthFlowEpoch((n) => n + 1)
  }, [])

  const signOut = useCallback(async () => {
    const { refresh } = loadStoredTokens()
    try {
      await apiLogout(refresh ?? undefined)
    } catch {
      /* still clear local session */
    }
    clearTokens()
    setAccessToken(null)
    bumpAuthFlow()
  }, [bumpAuthFlow])

  useEffect(() => {
    if (!authRequired) return

    let cancelled = false
    restoreOrValidate().then((token) => {
      if (!cancelled) {
        setAccessToken(token)
        setIsReady(true)
      }
    })
    return () => {
      cancelled = true
    }
  }, [authRequired])

  /** Re-check with server when another device logs in (one active session). */
  useEffect(() => {
    if (!authRequired || !accessToken) return

    const verify = async () => {
      try {
        await checkSession(accessToken)
      } catch {
        const { refresh } = loadStoredTokens()
        if (refresh) {
          try {
            const t = await refreshSession(refresh)
            saveTokens(t.access_token, t.refresh_token)
            setAccessToken(t.access_token)
            return
          } catch {
            /* kicked */
          }
        }
        clearTokens()
        setAccessToken(null)
        setAuthFlowEpoch((n) => n + 1)
      }
    }

    const onFocus = () => void verify()
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onFocus)
    const interval = window.setInterval(verify, 45_000)

    return () => {
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
      window.clearInterval(interval)
    }
  }, [authRequired, accessToken])

  const setSession = useCallback((access: string, refresh: string) => {
    saveTokens(access, refresh)
    setAccessToken(access)
  }, [])

  const value = useMemo(
    () => ({ accessToken, isReady, authRequired, authFlowEpoch, setSession, signOut }),
    [accessToken, isReady, authRequired, authFlowEpoch, setSession, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}