import { navigate } from '../../lib/navigate'
import { loginPathForPlans, setPlansAfterAuth } from '../../lib/checkoutIntent'
import { isPaidPlanId } from '../../lib/planTier'
import { useAuth } from '../auth/AuthContext'
import { HomeHeroHint } from './HomeHeroHint'
import { PricingSection } from './PricingSection'
import type { SitePlan } from './sitePlans'
import { PublicChrome, onNav } from './PublicChrome'
import '../drill/Drill.css'
import './PublicPages.css'

function goToPracticeOrSignIn(authRequired: boolean, accessToken: string | null) {
  if (!authRequired || accessToken) {
    navigate('/practice')
  } else {
    navigate('/login')
  }
}

function onPlanAction(
  plan: SitePlan,
  authRequired: boolean,
  accessToken: string | null,
) {
  if (plan.id === 'FREE') {
    goToPracticeOrSignIn(authRequired, accessToken)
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

export function PublicHome() {
  const { accessToken, authRequired } = useAuth()
  const onGetStarted = () => goToPracticeOrSignIn(authRequired, accessToken)

  return (
    <PublicChrome active="home">
      <div className="store-main">
        <section className="store-hero" id="about" data-script="devanagari">
          <div className="store-hero-copy">
            <p className="store-kicker">Bhagavad Gita · recitation practice</p>
            <h1>Build real recall—pada by pada, across all eighteen chapters.</h1>
            <p>
              Gitabhyas is built for people who want the Gita on their tongue, not on the screen. A
              short hint, silence while you recite, one more word only if you need it, and the book
              open when you want to confirm. The same rhythm every day—whether you are starting out or
              polishing exam-style recall.
            </p>
            <div className="store-hero-actions">
              <button type="button" className="store-btn store-btn-primary" onClick={onGetStarted}>
                Get started
              </button>
              <a href="/plans" className="store-btn store-btn-ghost" onClick={onNav('/plans')}>
                Plans &amp; pricing
              </a>
            </div>
          </div>
          <aside className="store-hero-aside">
            <HomeHeroHint />
          </aside>
        </section>

        <section className="store-section" id="how">
          <h2>How it works</h2>
          <p className="store-section-lead">
            Three steps. Repeat until the pada sits in memory—then move to the next.
          </p>
          <div className="store-how">
            <article>
              <h3>Ask</h3>
              <p>
                A clean card shows how the pada begins. You fill in the rest aloud, the way you would
                with a teacher listening.
              </p>
            </article>
            <article>
              <h3>Next word</h3>
              <p>
                One tap, one more word—same verse, no skipping ahead. Enough to unblock you without
                giving the whole line away.
              </p>
            </article>
            <article>
              <h3>Show</h3>
              <p>
                Open the surrounding ślokas when you want to verify. Close the book and keep going—no
                commentary wall, just the text you are learning.
              </p>
            </article>
          </div>
        </section>

        <PricingSection
          layout="home"
          onPlanAction={(plan) => onPlanAction(plan, authRequired, accessToken)}
        />

        <section className="store-section" id="faq">
          <h2>FAQ</h2>
          <div className="store-faq">
            <details open>
              <summary>Is Gitabhyas right for beginners?</summary>
              <p>
                Yes. You begin with short hints and build length at your pace. When you want the full
                Gita and richer filters, pick Plus, Pro, or Premium—all use the same Ask · Next word ·
                Show habit.
              </p>
            </details>
            <details>
              <summary>How do I start?</summary>
              <p>
                Tap Get started, create your account, and open practice. You will feel the flow in your
                first session.
              </p>
            </details>
            <details>
              <summary>Which plan should I pick?</summary>
              <p>
                Plus opens all chapters. Pro adds speaker practice and similar-sounding ślokas—ideal if
                you confuse lines that sound alike. Premium adds ask-by-number for students who already
                think in chapter.verse. See the pricing table above or the{' '}
                <a href="/plans" onClick={onNav('/plans')}>
                  pricing page
                </a>
                .
              </p>
            </details>
            <details>
              <summary>Can I change or cancel plan later?</summary>
              <p>
                Yes. Upgrade anytime in the app. On a paid plan, cancel so it does not renew—you keep that
                plan until the end of the month you already paid for, then your account returns to Free.
                Free has no subscription to cancel. More in our{' '}
                <a href="/terms#refunds" onClick={onNav('/terms#refunds')}>
                  cancellation and refunds
                </a>{' '}
                section—or email <a href="mailto:gitabhyas@gmail.com">gitabhyas@gmail.com</a>.
              </p>
            </details>
            <details>
              <summary>Do I need OTP to view this website?</summary>
              <p>
                No. Home, pricing, contact, terms, and privacy are public. Mobile OTP is only required
                to sign in for practice and subscription checkout.
              </p>
            </details>
            <details>
              <summary>Is this a course or translation?</summary>
              <p>
                No lectures, no English glosses—Gitabhyas is recitation practice for people who want the
                Sanskrit (and Telugu where we offer it) in active memory.
              </p>
            </details>
          </div>
        </section>
      </div>
    </PublicChrome>
  )
}