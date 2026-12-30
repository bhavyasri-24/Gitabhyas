import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { fetchMe, type MeResponse } from '../api/me'
import { ApiError } from '../api/http'
import { isAuthEnabled } from '../api/config'
import {
  entitlementsFromMe,
  FREE_ENTITLEMENTS,
  type Entitlements,
} from '../lib/entitlements'
import {
  clearMeSnapshot,
  loadMeSnapshot,
  saveMeSnapshot,
} from '../lib/meSnapshotCache'
import { useAuth } from '../features/auth/AuthContext'

type RefetchOptions = {
  background?: boolean
}

type MeContextValue = {
  me: MeResponse | null
  entitlements: Entitlements
  loading: boolean
  error: string | null
  /** Apply a /api/me or PATCH /api/me/profile payload without another round trip. */
  applyMe: (data: MeResponse) => void
  refetch: (options?: RefetchOptions) => Promise<void>
}

const MeContext = createContext<MeContextValue | null>(null)

function initialEntitlements(): Entitlements {
  const snap = loadMeSnapshot()
  return snap ? entitlementsFromMe(snap) : FREE_ENTITLEMENTS
}

function initialMe(): MeResponse | null {
  return loadMeSnapshot()
}

export function MeProvider({ children }: { children: ReactNode }) {
  const authApi = isAuthEnabled()
  const { accessToken } = useAuth()
  const [me, setMe] = useState<MeResponse | null>(() => (authApi ? initialMe() : null))
  const [entitlements, setEntitlements] = useState<Entitlements>(() =>
    authApi ? initialEntitlements() : FREE_ENTITLEMENTS,
  )
  const [loading, setLoading] = useState(Boolean(authApi && accessToken && !loadMeSnapshot()))
  const [error, setError] = useState<string | null>(null)
  const hasLoadedRef = useRef(Boolean(loadMeSnapshot()))

  const applyMe = useCallback((data: MeResponse) => {
    setMe(data)
    setEntitlements(entitlementsFromMe(data))
    saveMeSnapshot(data)
    hasLoadedRef.current = true
  }, [])

  const refetch = useCallback(
    async (options?: RefetchOptions) => {
      const background = Boolean(options?.background && hasLoadedRef.current)

      if (!authApi) {
        setMe(null)
        setEntitlements(FREE_ENTITLEMENTS)
        setLoading(false)
        setError(null)
        hasLoadedRef.current = false
        return
      }
      if (!accessToken) {
        setLoading(false)
        if (!authApi || !loadMeSnapshot()) {
          setMe(null)
          setEntitlements(FREE_ENTITLEMENTS)
          setError(null)
          hasLoadedRef.current = false
        }
        return
      }

      if (!background) {
        setLoading(true)
      }
      setError(null)
      try {
        const data = await fetchMe(accessToken)
        applyMe(data)
      } catch (err) {
        if (!background) {
          setMe(null)
          setEntitlements(FREE_ENTITLEMENTS)
          hasLoadedRef.current = false
          clearMeSnapshot()
        }
        const message =
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Failed to load account'
        setError(message)
      } finally {
        setLoading(false)
      }
    },
    [accessToken, authApi, applyMe],
  )

  useEffect(() => {
    void refetch({ background: hasLoadedRef.current })
  }, [refetch])

  return (
    <MeContext.Provider value={{ me, entitlements, loading, error, applyMe, refetch }}>
      {children}
    </MeContext.Provider>
  )
}

export function useMe(): MeContextValue {
  const ctx = useContext(MeContext)
  if (!ctx) {
    throw new Error('useMe must be used within MeProvider')
  }
  return ctx
}