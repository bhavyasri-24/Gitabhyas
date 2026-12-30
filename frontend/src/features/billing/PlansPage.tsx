import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createCheckout, type CheckoutPlanId } from '../../api/billing'
import { ApiError } from '../../api/http'
import { isAuthEnabled } from '../../api/config'
import { useAuth } from '../auth/AuthContext'
import { useMe } from '../../hooks/useMe'
import { AppToast } from '../../components/AppToast'
import { PLANS_APP_TAGLINE, SITE_PLANS } from '../public/sitePlans'
import { downgradeBlockMessage, isPaidPlanId, isSameOrLowerPlan, planTier } from '../../lib/planTier'
import { PlanStatusTag } from '../profile/PlanStatusTag'
import { formatProfileDate, planTagTone } from '../profile/profilePlanStatus'
import { LoadingScreen } from '../../components/LoadingScreen'
import '../../components/LoadingScreen.css'
import { clearPlansAfterAuth } from '../../lib/checkoutIntent'
import { ScreenHeader } from '../../components/ScreenHeader'
import '../auth/Auth.css'
import '../drill/Drill.css'
import './Billing.css'

const PAID_PLANS = SITE_PLANS.filter((p) => p.id !== 'FREE')

type ToastState = { message: string; variant: 'info' | 'success' | 'error' }

export function PlansPage() {
  const { accessToken } = useAuth()
  const authApi = isAuthEnabled()
  const { me } = useMe()
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<ToastState | null>(null)
  const [loadingPlan, setLoadingPlan] = useState<CheckoutPlanId | null>(null)

  const currentPlanId = me?.plan.id ?? 'FREE'
  const currentPlanName = me?.plan.name ?? 'Free'
  const onPaidTier = isPaidPlanId(currentPlanId)
  const currentTier = planTier(currentPlanId)

  const planById = useMemo(
    () => new Map(PAID_PLANS.map((p) => [p.id as CheckoutPlanId, p])),
    [],
  )

  const checkoutInFlight = useRef(false)
  const onChoose = useCallback(
    async (planId: CheckoutPlanId) => {
      if (!authApi || !accessToken) {
        setError('Sign in to subscribe.')
        return
      }
      if (checkoutInFlight.current) return
      checkoutInFlight.current = true
      const planMeta = planById.get(planId)!

      if (onPaidTier && planId === currentPlanId) {
        checkoutInFlight.current = false
        setToast({
          variant: 'info',
          message:
            me?.subscription.cancel_at_period_end
              ? `You still have ${currentPlanName} until your billing period ends. Use “Keep my plan” on Profile to turn renewal back on, or subscribe again after it expires.`
              : 'Already on the same plan.',
        })
        return
      }

      if (onPaidTier && isSameOrLowerPlan(currentPlanId, planId)) {
        checkoutInFlight.current = false
        setToast({
          variant: 'info',
          message: downgradeBlockMessage(planMeta.name),
        })
        return
      }

      setError(null)
      setLoadingPlan(planId)
      try {
        const res = await createCheckout(accessToken, planId)
        window.location.href = res.checkout_url
      } catch (err) {
        checkoutInFlight.current = false
        const msg =
          err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Checkout failed'
        setToast({ variant: 'error', message: msg })
        setLoadingPlan(null)
      }
    },
    [
      accessToken,
      authApi,
      currentPlanId,
      currentPlanName,
      me?.subscription.cancel_at_period_end,
      onPaidTier,
      planById,
    ],
  )

  const planButtonLabel = (planId: CheckoutPlanId, name: string): string => {
    if (!onPaidTier) return 'Subscribe'
    if (planId === currentPlanId) return 'Current plan'
    if (planTier(planId) > currentTier) return `Upgrade to ${name}`
    return `Subscribe to ${name}`
  }

  const planDisabled = loadingPlan !== null

  useEffect(() => {
    clearPlansAfterAuth()
  }, [])

  useEffect(() => {
    const onPageShow = () => {
      checkoutInFlight.current = false
      setLoadingPlan(null)
    }
    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [])
  const renewalCancelled = Boolean(me?.subscription.cancel_at_period_end)
  const accessEndsLabel = formatProfileDate(me?.subscription.access_ends_at)
  const showFreePlanHeader = Boolean(me && !onPaidTier)

  return (
    <div className="drill-shell drill-shell--loadable">
      {toast ? (
        <AppToast
          message={toast.message}
          variant={toast.variant}
          placement="top"
          onDismiss={() => setToast(null)}
        />
      ) : null}
      {loadingPlan ? (
        <div className="loading-overlay" role="status" aria-live="polite" aria-busy="true">
          <LoadingScreen embedded message="Opening checkout…" />
        </div>
      ) : null}
      <ScreenHeader title="Plans" />
      <div className="drill-scroll app-scroll-y plans-page">
        <p className="plans-lead">
          {PLANS_APP_TAGLINE.prefix} {PLANS_APP_TAGLINE.emphasis}
        </p>
        {showFreePlanHeader || renewalCancelled ? (
          <header className="plans-intro">
          {showFreePlanHeader ? (
            <p className="plans-current-line">
              <span className="plans-current-label">Your plan</span>
              <PlanStatusTag tone={planTagTone(me!.plan.id)} name={currentPlanName} />
            </p>
          ) : null}
          {renewalCancelled ? (
            <p className="plans-renewal-hint">
              Renewal cancelled
              {accessEndsLabel ? ` — access until ${accessEndsLabel}` : ''}. Use{' '}
              <strong>Keep my plan</strong> on Profile to turn billing back on.
            </p>
          ) : null}
          </header>
        ) : null}

        <div className="plans-stack">
          {PAID_PLANS.map((p) => {
            const planId = p.id as CheckoutPlanId
            const isCurrent = onPaidTier && planId === currentPlanId
            const isLower = onPaidTier && isSameOrLowerPlan(currentPlanId, planId) && planId !== currentPlanId
            return (
              <article
                key={p.id}
                className={[
                  'plans-card',
                  p.featured ? 'plans-card--featured' : '',
                  isCurrent ? 'plans-card--current' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {p.badge ? <span className="plans-card-ribbon">{p.badge}</span> : null}
                {isCurrent ? (
                  <PlanStatusTag
                    tone={planTagTone(currentPlanId)}
                    name="Current plan"
                    className="plans-card-status"
                  />
                ) : null}
                <div className="plans-card-head">
                  <h2 className="plans-card-name">{p.name}</h2>
                </div>
                <p className="plans-card-price">
                  <span className="plans-card-price-value">{p.priceLabel}</span>
                  <span className="plans-card-price-period">{p.period}</span>
                </p>
                <ul className="plans-features">
                  {p.points.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
                {isLower ? (
                  <p className="plans-included-note">Included in your {currentPlanName} plan.</p>
                ) : null}
                <div className="plans-card-action">
                  <button
                    type="button"
                    className={isCurrent ? 'btn secondary' : 'btn primary'}
                    disabled={planDisabled}
                    aria-current={isCurrent ? 'true' : undefined}
                    onClick={() => void onChoose(planId)}
                  >
                    {loadingPlan === planId ? 'Opening…' : planButtonLabel(planId, p.name)}
                  </button>
                </div>
              </article>
            )
          })}
        </div>

        {error ? <p className="drill-error">{error}</p> : null}
      </div>
    </div>
  )
}