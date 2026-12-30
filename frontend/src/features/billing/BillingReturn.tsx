import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { fetchOrderStatus } from '../../api/billing'
import { isAuthEnabled } from '../../api/config'
import { useMe } from '../../hooks/useMe'
import { useAuth } from '../auth/AuthContext'
import { ScreenHeader } from '../../components/ScreenHeader'
import { navigate } from '../../lib/navigate'
import '../drill/Drill.css'
import './Billing.css'

const UX_POLL_MS = 2500
const UX_MAX_MS = 120_000

function orderIdFromQuery(): string | null {
  const params = new URLSearchParams(window.location.search)
  return params.get('order_id')
}

function BillingReturnLayout({ children }: { children: ReactNode }) {
  return (
    <div className="drill-shell">
      <ScreenHeader title="Payment" />
      <div className="billing-return-shell billing-return-shell--with-header">{children}</div>
    </div>
  )
}

function BillingSpinnerIcon() {
  return (
    <div className="billing-status-icon billing-status-icon--loading" aria-hidden>
      <div className="billing-spinner" />
    </div>
  )
}

function BillingSuccessIcon() {
  return (
    <div className="billing-status-icon billing-status-icon--success" aria-hidden>
      <svg className="billing-check" viewBox="0 0 24 24" role="img" aria-label="Success">
        <path d="M5 13l4 4L19 7" />
      </svg>
    </div>
  )
}

export function BillingReturn() {
  const { accessToken } = useAuth()
  const authApi = isAuthEnabled()
  const orderId = orderIdFromQuery()
  const { refetch: refetchMe } = useMe()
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
        if (st === 'succeeded' || st === 'failed' || st === 'expired') return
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
      <BillingReturnLayout>
        <div className="billing-return-card" role="status" aria-live="polite">
          <BillingSuccessIcon />
          <p className="hint-kicker billing-return-title">Payment confirmed</p>
          <p className="hint-empty billing-return-body">Your plan is updated. Happy practice!</p>
          <div className="billing-return-actions">
            <button type="button" className="btn primary" onClick={() => navigate('/practice')}>
              Back to practice
            </button>
          </div>
        </div>
      </BillingReturnLayout>
    )
  }

  if (status === 'failed') {
    return (
      <BillingReturnLayout>
        <div className="billing-return-card">
          <p className="hint-kicker billing-return-title">Payment failed</p>
          <p className="hint-empty billing-return-body">
            The bank or wallet did not complete this payment. You were not charged for this attempt. Try again
            from Plans when ready.
          </p>
          <div className="billing-return-actions">
            <button type="button" className="btn primary" onClick={() => navigate('/plans')}>
              View plans
            </button>
          </div>
        </div>
      </BillingReturnLayout>
    )
  }

  if (status === 'expired') {
    return (
      <BillingReturnLayout>
        <div className="billing-return-card">
          <p className="hint-kicker billing-return-title">Payment window expired</p>
          <p className="hint-empty billing-return-body">
            This checkout was not completed in time. Start a new payment from Plans.
          </p>
          <div className="billing-return-actions">
            <button type="button" className="btn primary" onClick={() => navigate('/plans')}>
              View plans
            </button>
          </div>
        </div>
      </BillingReturnLayout>
    )
  }

  if (status === 'missing_order') {
    return (
      <BillingReturnLayout>
        <div className="billing-return-card">
          <p className="hint-kicker billing-return-title">Order not found</p>
          <p className="hint-empty billing-return-body">
            This return link is missing an order. Start checkout again from Plans.
          </p>
          <div className="billing-return-actions">
            <button type="button" className="btn primary" onClick={() => navigate('/plans')}>
              View plans
            </button>
          </div>
        </div>
      </BillingReturnLayout>
    )
  }

  return (
    <BillingReturnLayout>
      <div className="billing-return-card" role="status" aria-live="polite" aria-busy={!softWait}>
        <BillingSpinnerIcon />
        <p className="hint-kicker billing-return-title">Confirming payment</p>
        <p className="hint-empty billing-return-body">
          {softWait
            ? 'Still pending with the bank or webhook. If you went back without paying, return to practice. If you paid, tap Check again — your plan updates once payment is confirmed.'
            : 'Checking Cashfree. If you cancelled or used Back without paying, you can return to practice now.'}
        </p>
        <div className="billing-return-actions">
          <button type="button" className="btn primary" onClick={() => navigate('/practice')}>
            Back to practice
          </button>
          {softWait ? (
            <button type="button" className="btn primary" onClick={() => void poll()}>
              Check again
            </button>
          ) : null}
        </div>
      </div>
    </BillingReturnLayout>
  )
}