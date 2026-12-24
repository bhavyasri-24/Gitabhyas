import { useEffect, type MouseEvent, type ReactNode } from 'react'
import { navigate } from '../../lib/navigate'
import { useAuth } from '../auth/AuthContext'

const SUPPORT_EMAIL = 'gitabhyas@gmail.com'

export function PublicChrome({ children }: { children: ReactNode }) {
  const { accessToken, authRequired } = useAuth()

  useEffect(() => {
    const id = window.location.hash.replace('#', '')
    if (!id) return
    const t = window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ block: 'start' })
    }, 50)
    return () => window.clearTimeout(t)
  }, [])

  return (
    <div className="store">
      <p className="store-promo">
        Bhagavad Gita recitation practice · Plans from ₹20/month · {SUPPORT_EMAIL}
      </p>
      <header className="store-head">
        <div className="store-head-inner">
          <a href="/" className="store-logo" onClick={onNav('/')}>
            Gitabhyas
          </a>
          <nav className="store-head-nav store-head-nav--main" aria-label="Main">
            <a href="/#about" onClick={onNav('/#about')}>
              About
            </a>
            <a href="/#how" onClick={onNav('/#how')}>
              How it works
            </a>
            <a href="/#plans" onClick={onNav('/#plans')}>
              Plans
            </a>
            <a href="/#faq" onClick={onNav('/#faq')}>
              FAQ
            </a>
            {!authRequired || accessToken ? (
              <a href="/practice" className="store-head-signin" onClick={onNav('/practice')}>
                Practice
              </a>
            ) : (
              <a href="/login" className="store-head-signin" onClick={onNav('/login')}>
                Sign in
              </a>
            )}
          </nav>
        </div>
      </header>
      {children}
      <footer className="store-foot">
        <div className="store-foot-grid">
          <div>
            <h2>Gitabhyas</h2>
            <p>
              Recitation practice for the Bhagavad Gita. Memorise padas with short hints and open the
              book when you need it.
            </p>
            <p>
              <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
            </p>
          </div>
          <div>
            <h2>Explore</h2>
            <ul>
              <li>
                <a href="/#about" onClick={onNav('/#about')}>
                  About
                </a>
              </li>
              <li>
                <a href="/#how" onClick={onNav('/#how')}>
                  How it works
                </a>
              </li>
              <li>
                <a href="/#plans" onClick={onNav('/#plans')}>
                  Plans
                </a>
              </li>
              <li>
                <a href="/#faq" onClick={onNav('/#faq')}>
                  FAQ
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h2>Help</h2>
            <ul>
              <li>
                <a href={`mailto:${SUPPORT_EMAIL}`}>Email support</a>
              </li>
              <li>
                <a href="/terms#refunds" onClick={onNav('/terms#refunds')}>
                  Cancellation and refunds
                </a>
              </li>
              <li>
                <a href="/login" onClick={onNav('/login')}>
                  Sign in
                </a>
              </li>
            </ul>
          </div>
          <div>
            <h2>Legal</h2>
            <ul>
              <li>
                <a href="/privacy" onClick={onNav('/privacy')}>
                  Privacy policy
                </a>
              </li>
              <li>
                <a href="/terms" onClick={onNav('/terms')}>
                  Terms of use
                </a>
              </li>
            </ul>
          </div>
        </div>
        <p className="store-foot-copy">
          © {new Date().getFullYear()} Gitabhyas · {SUPPORT_EMAIL} · Last updated 24 December 2026.
        </p>
      </footer>
    </div>
  )
}

export function onNav(path: string) {
  return (ev: MouseEvent<HTMLAnchorElement>) => {
    ev.preventDefault()
    navigate(path)
    const hash = path.includes('#') ? path.slice(path.indexOf('#') + 1) : ''
    if (hash) {
      window.setTimeout(() => {
        document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 80)
    } else {
      window.scrollTo(0, 0)
    }
  }
}