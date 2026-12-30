import { navigate } from '../../lib/navigate'
import { loginPathForPlans, setPlansAfterAuth } from '../../lib/checkoutIntent'
import { isPaidPlanId } from '../../lib/planTier'
import { useAuth } from '../auth/AuthContext'
import type { SitePlan } from './sitePlans'
import { PricingSection } from './PricingSection'
import { PublicChrome } from './PublicChrome'
import './PublicPages.css'

function goPlanAction(
  plan: SitePlan,
  authRequired: boolean,
  accessToken: string | null,
) {
  if (plan.id === 'FREE') {
    if (authRequired && !accessToken) {
      navigate('/login')
      return
    }
    navigate('/practice')
    return
  }
  if (isPaidPlanId(plan.id)) {
    if (authRequired && !accessToken) {
      setPlansAfterAuth()
      navigate(loginPathForPlans())
      return
    }
    navigate('/plans')
    return
  }
  navigate('/plans')
}

export function PublicPlansPage() {
  const { accessToken, authRequired } = useAuth()

  return (
    <PublicChrome active="pricing">
      <div className="store-main">
        <header className="store-pricing-hero">
          <h1 className="store-page-title">Choose your plan</h1>
          <p className="store-section-lead">
            Gitabhyas subscriptions are billed monthly in INR. Sign in only when you are ready to
            practise or pay.
          </p>
        </header>
        <PricingSection
          layout="page"
          showTitle={false}
          onPlanAction={(plan) => goPlanAction(plan, authRequired, accessToken)}
        />
        <section className="store-section store-pricing-faq">
          <h2>Billing questions</h2>
          <div className="store-faq">
            <details>
              <summary>When am I charged?</summary>
              <p>
                When you subscribe, you pay for the current month through our checkout partner. The
                plan renews monthly until you cancel in the app.
              </p>
            </details>
            <details>
              <summary>Can I cancel?</summary>
              <p>
                Yes. Cancel so the plan does not renew—you keep paid features until the end of the
                billing period you already paid for. Details are in our Terms under cancellation and
                refunds.
              </p>
            </details>
          </div>
        </section>
      </div>
    </PublicChrome>
  )
}