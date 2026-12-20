import { useCallback, useEffect, useState } from 'react'
import { fetchMe, type MeResponse } from '../api/me'
import { ApiError } from '../api/http'
import {
  entitlementsFromMe,
  FREE_ENTITLEMENTS,
  type Entitlements,
} from '../lib/entitlements'

type UseMeResult = {
  me: MeResponse | null
  entitlements: Entitlements
  loading: boolean
  error: string | null
  refetch: () => Promise<void>
}

export function useMe(accessToken: string | null, enabled: boolean): UseMeResult {
  const [me, setMe] = useState<MeResponse | null>(null)
  const [entitlements, setEntitlements] = useState<Entitlements>(FREE_ENTITLEMENTS)
  const [loading, setLoading] = useState(Boolean(enabled && accessToken))
  const [error, setError] = useState<string | null>(null)

  const refetch = useCallback(async () => {
    if (!enabled) {
      setMe(null)
      setEntitlements(FREE_ENTITLEMENTS)
      setLoading(false)
      setError(null)
      return
    }
    if (!accessToken) {
      setMe(null)
      setEntitlements(FREE_ENTITLEMENTS)
      setLoading(false)
      setError(null)
      return
    }

    setLoading(true)
    setError(null)
    try {
      const data = await fetchMe(accessToken)
      setMe(data)
      setEntitlements(entitlementsFromMe(data))
    } catch (err) {
      setMe(null)
      setEntitlements(FREE_ENTITLEMENTS)
      const message =
        err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Failed to load account'
      setError(message)
    } finally {
      setLoading(false)
    }
  }, [accessToken, enabled])

  useEffect(() => {
    void refetch()
  }, [refetch])

  return { me, entitlements, loading, error, refetch }
}