import { useCallback, useState } from 'react'
import { createCheckout, type CheckoutPlanId } from '../../api/billing'
import { ApiError } from '../../api/http'
import { isAuthEnabled } from '../../api/config'
import { useAuth } from '../auth/AuthContext'
import { LoadingScreen } from '../../components/LoadingScreen'
import '../../components/LoadingScreen.css'
import { ScreenHeader } from '../../components/ScreenHeader'
import '../drill/Drill.css'

const PLANS: { id: CheckoutPlanId; name: string; price: number; blurb: string }[] = [
  { id: 'PLUS', name: 'Plus', price: 20, blurb: 'All chapters 1–18' },
  {
    id: 'PRO',
    name: 'Pro',
    price: 50,
    blurb: 'Plus + practice by speaker (uvacha) + hard / similar-sounding ślokas',
  },
  {
    id: 'PREMIUM',
    name: 'Premium',
    price: 80,
    blurb: 'Pro + ask by śloka number (exam-style chapter.verse hints)',
  },
]

export function PlansPage() {
  const { accessToken } = useAuth()
  const authApi = isAuthEnabled()
  const [error, setError] = useState<string | null>(null)
  const [loadingPlan, setLoadingPlan] = useState<CheckoutPlanId | null>(null)

  const onChoose = useCallback(
    async (planId: CheckoutPlanId) => {
      if (!authApi || !accessToken) {
        setError('Sign in to subscribe.')
        return
      }
      setError(null)
      setLoadingPlan(planId)
      try {
        const res = await createCheckout(accessToken, planId)
        window.location.href = res.checkout_url
      } catch (err) {
        const msg =
          err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Checkout failed'
        setError(msg)
        setLoadingPlan(null)
      }
    },
    [accessToken, authApi],
  )

  return (
    <div className="drill-shell drill-shell--loadable">
      {loadingPlan ? (
        <div className="loading-overlay loading-overlay--fixed" role="status" aria-live="polite" aria-busy="true">
          <LoadingScreen embedded message="Opening checkout…" />
        </div>
      ) : null}
      <ScreenHeader title="Plans" />
      <div className="drill-scroll app-scroll-y">
        {PLANS.map((p) => (
          <article key={p.id} className="hint-card" style={{ marginBottom: '1rem' }}>
            <h2 className="hint-kicker">{p.name}</h2>
            <p className="hint-empty">
              ₹{p.price}/month — {p.blurb}
            </p>
            <button
              type="button"
              className="btn primary"
              disabled={loadingPlan !== null}
              onClick={() => void onChoose(p.id)}
            >
              {loadingPlan === p.id ? 'Opening…' : 'Subscribe'}
            </button>
          </article>
        ))}
        {error ? <p className="drill-error">{error}</p> : null}
      </div>
    </div>
  )
}