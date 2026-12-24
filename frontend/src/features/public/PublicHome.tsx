import { navigate } from '../../lib/navigate'
import { useAuth } from '../auth/AuthContext'
import { HomeHeroHint } from './HomeHeroHint'
import { PublicChrome, onNav } from './PublicChrome'
import '../drill/Drill.css'
import './PublicPages.css'

const PLANS = [
  {
    id: 'FREE',
    name: 'Free',
    price: '₹0',
    period: 'to start',
    badge: 'Start here',
    points: ['Chapters 1–5', 'Ask · Next word · Show'],
    cta: 'Create account',
  },
  {
    id: 'PLUS',
    name: 'Plus',
    price: '₹20',
    period: 'per month',
    badge: null,
    points: ['Chapters 1–18', 'Ask · Next word · Show'],
    cta: 'Sign in to subscribe',
  },
  {
    id: 'PRO',
    name: 'Pro',
    price: '₹50',
    period: 'per month',
    badge: 'Popular',
    points: [
      'Chapters 1–18',
      'Ask · Next word · Show',
      'Practice by speaker',
      'Hard / similar ślokas',
    ],
    cta: 'Sign in to subscribe',
  },
  {
    id: 'PREMIUM',
    name: 'Premium',
    price: '₹80',
    period: 'per month',
    badge: null,
    points: [
      'Chapters 1–18',
      'Ask · Next word · Show',
      'Practice by speaker',
      'Hard / similar ślokas',
      'Ask by śloka number',
    ],
    cta: 'Sign in to subscribe',
  },
] as const

function goToPracticeOrSignIn(authRequired: boolean, accessToken: string | null) {
  if (!authRequired || accessToken) {
    navigate('/practice')
  } else {
    navigate('/login')
  }
}

export function PublicHome() {
  const { accessToken, authRequired } = useAuth()
  const onGetStarted = () => goToPracticeOrSignIn(authRequired, accessToken)

  return (
    <PublicChrome>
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
            <a href="#plans" className="store-btn store-btn-ghost" onClick={onNav('/#plans')}>
              View plans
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

      <section className="store-section" id="plans">
        <h2>Plans</h2>
        <p className="store-section-lead">
          Same core practice on every plan. Choose the depth that matches where you are today—full
          Gita coverage, speaker drills, or number-based recall for advanced students.
        </p>
        <div className="store-plans">
          {PLANS.map((p) => (
            <article key={p.id} className="store-plan">
              <div className="store-plan-top">
                <h3>{p.name}</h3>
                {p.badge ? <span className="store-plan-badge">{p.badge}</span> : null}
              </div>
              <p className="store-plan-price">
                {p.price}
                <span> {p.period}</span>
              </p>
              <ul>
                {p.points.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <button type="button" className="store-btn store-btn-primary" onClick={onGetStarted}>
                {p.cta}
              </button>
            </article>
          ))}
        </div>
      </section>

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
              think in chapter.verse. Compare the lists above and subscribe in the app when you are
              ready.
            </p>
          </details>
          <details>
            <summary>
              Can I change or cancel plan later?
            </summary>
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