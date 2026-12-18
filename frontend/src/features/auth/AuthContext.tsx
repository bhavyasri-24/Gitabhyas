import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { logout as apiLogout, refreshSession } from '../../api/auth'
import { isAuthEnabled } from '../../api/config'
import { clearTokens, loadStoredTokens, saveTokens } from './authSession'

type AuthContextValue = {
  accessToken: string | null
  isReady: boolean
  authRequired: boolean
  setSession: (access: string, refresh: string) => void
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const authRequired = isAuthEnabled()
  const [accessToken, setAccessToken] = useState<string | null>(null)
  const [isReady, setIsReady] = useState(!authRequired)

  useEffect(() => {
    if (!authRequired) return

    const { access, refresh } = loadStoredTokens()
    if (access) {
      setAccessToken(access)
      setIsReady(true)
      return
    }

    if (refresh) {
      refreshSession(refresh)
        .then((t) => {
          saveTokens(t.access_token, t.refresh_token)
          setAccessToken(t.access_token)
        })
        .catch(() => {
          clearTokens()
        })
        .finally(() => setIsReady(true))
      return
    }

    setIsReady(true)
  }, [authRequired])

  const setSession = useCallback((access: string, refresh: string) => {
    saveTokens(access, refresh)
    setAccessToken(access)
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
  }, [])

  const value = useMemo(
    () => ({ accessToken, isReady, authRequired, setSession, signOut }),
    [accessToken, isReady, authRequired, setSession, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}