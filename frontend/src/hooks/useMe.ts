import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchMe, type MeResponse } from '../api/me'
import { ApiError } from '../api/http'
import {
  entitlementsFromMe,
  FREE_ENTITLEMENTS,
  type Entitlements,
} from '../lib/entitlements'

type RefetchOptions = {
  /** Keep prior entitlements visible (no loading gate) — for trial polling / background sync. */
  background?: boolean
}

type UseMeResult = {
  me: MeResponse | null
  entitlements: Entitlements
  loading: boolean
  error: string | null
  refetch: (options?: RefetchOptions) => Promise<void>
}

export function useMe(accessToken: string | null, enabled: boolean): UseMeResult {
  const [me, setMe] = useState<MeResponse | null>(null)
  const [entitlements, setEntitlements] = useState<Entitlements>(FREE_ENTITLEMENTS)
  const [loading, setLoading] = useState(Boolean(enabled && accessToken))
  const [error, setError] = useState<string | null>(null)
  const hasLoadedRef = useRef(false)

  const refetch = useCallback(
    async (options?: RefetchOptions) => {
      const background = Boolean(options?.background && hasLoadedRef.current)

      if (!enabled) {
        setMe(null)
        setEntitlements(FREE_ENTITLEMENTS)
        setLoading(false)
        setError(null)
        hasLoadedRef.current = false
        return
      }
      if (!accessToken) {
        setMe(null)
        setEntitlements(FREE_ENTITLEMENTS)
        setLoading(false)
        setError(null)
        hasLoadedRef.current = false
        return
      }

      if (!background) {
        setLoading(true)
      }
      setError(null)
      try {
        const data = await fetchMe(accessToken)
        setMe(data)
        setEntitlements(entitlementsFromMe(data))
        hasLoadedRef.current = true
      } catch (err) {
        if (!background) {
          setMe(null)
          setEntitlements(FREE_ENTITLEMENTS)
          hasLoadedRef.current = false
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
    [accessToken, enabled],
  )

  useEffect(() => {
    void refetch()
  }, [refetch])

  return { me, entitlements, loading, error, refetch }
}