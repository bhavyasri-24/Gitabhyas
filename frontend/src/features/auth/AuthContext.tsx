import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { checkSession, logout as apiLogout, refreshSession } from '../../api/auth'
import { registerAuthRefreshBridge } from '../../api/authRefreshCoordinator'
import { isAuthEnabled } from '../../api/config'
import { prefetchVerseCorpusNow } from '../../lib/loadVerses'
import { clearMeSnapshot } from '../../lib/meSnapshotCache'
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
    prefetchVerseCorpusNow()
  }, [])

  useEffect(() => {
    if (!authRequired) return
    registerAuthRefreshBridge({
      setAccessToken,
      onSessionExpired: bumpAuthFlow,
    })
  }, [authRequired, bumpAuthFlow])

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
    clearMeSnapshot()
    bumpAuthFlow()
  }, [bumpAuthFlow])

  /** Tab focus: one-device kick check; 401/403 refresh is handled inside apiFetch. */
  useEffect(() => {
    if (!authRequired || !accessToken) return

    const verify = () => {
      void checkSession(accessToken).catch(() => {
        /* apiFetch refreshes on 401/403; on failure clears session via bridge */
      })
    }

    const onFocus = () => verify()
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onFocus)

    return () => {
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onFocus)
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