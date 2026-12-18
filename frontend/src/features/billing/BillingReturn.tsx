import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchOrderStatus } from '../../api/billing'
import { isAuthEnabled } from '../../api/config'
import { useMe } from '../../hooks/useMe'
import { useAuth } from '../auth/AuthContext'
import '../drill/Drill.css'

const UX_POLL_MS = 2500
const UX_MAX_MS = 120_000

function orderIdFromQuery(): string | null {
  const params = new URLSearchParams(window.location.search)
  return params.get('order_id')
}

export function BillingReturn() {
  const { accessToken } = useAuth()
  const authApi = isAuthEnabled()
  const orderId = orderIdFromQuery()
  const { refetch: refetchMe } = useMe(accessToken, authApi)
  const [status, setStatus] = useState<string>('confirming')
  const [softWait, setSoftWait] = useState(false)
  const started = useRef(Date.now())

  const poll = useCallback(async () => {
    if (!authApi || !accessToken || !orderId) return
    const ord = await fetchOrderStatus(accessToken, orderId)
    setStatus(ord.status)
    if (ord.status === 'succeeded') {
      await refetchMe()
    }
    return ord.status
  }, [accessToken, authApi, orderId, refetchMe])

  useEffect(() => {
    if (!orderId) {
      setStatus('missing_order')
      return
    }
    let cancelled = false
    const tick = async () => {
      try {
        const st = await poll()
        if (cancelled) return
        if (st === 'succeeded') return
        if (Date.now() - started.current > UX_MAX_MS) {
          setSoftWait(true)
          return
        }
        window.setTimeout(() => void tick(), UX_POLL_MS)
      } catch {
        if (!cancelled) setSoftWait(true)
      }
    }
    void tick()
    return () => {
      cancelled = true
    }
  }, [orderId, poll])

  if (status === 'succeeded') {
    return (
      <div className="drill-shell">
        <p className="hint-kicker">Payment confirmed</p>
        <p className="hint-empty">Your plan is updated. Happy practice!</p>
        <a href="/" className="btn primary">
          Continue
        </a>
      </div>
    )
  }

  return (
    <div className="drill-shell">
      <p className="hint-kicker">Confirming payment</p>
      <p className="hint-empty">
        {softWait
          ? 'This is taking longer than usual. Your plan will update automatically once the bank confirms — tap Refresh or open Plans later.'
          : 'Please wait while we confirm with the bank…'}
      </p>
      <button type="button" className="btn primary" onClick={() => void poll()}>
        Refresh
      </button>
      <a href="/plans" className="btn ghost">
        Plans
      </a>
    </div>
  )
}