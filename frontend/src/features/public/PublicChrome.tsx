import { useEffect, type MouseEvent, type ReactNode } from 'react'
import { navigate } from '../../lib/navigate'
import { useAuth } from '../auth/AuthContext'
import { PUBLIC_BUSINESS } from './siteBusiness'
import { SITE_PLANS } from './sitePlans'

export type PublicNavKey = 'home' | 'pricing' | 'contact' | 'terms' | 'privacy'

type Props = {
  children: ReactNode
  active?: PublicNavKey
}

const STRUCTURED_OFFERS = SITE_PLANS.filter((p) => p.priceInr > 0).map((p) => ({
  '@type': 'Offer',
  name: `${PUBLIC_BUSINESS.name} ${p.name}`,
  price: String(p.priceInr),
  priceCurrency: PUBLIC_BUSINESS.currency,
  url: typeof window !== 'undefined' ? `${window.location.origin}/plans` : '/plans',
}))

const STRUCTURED_DATA = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: PUBLIC_BUSINESS.name,
  applicationCategory: 'EducationalApplication',
  operatingSystem: 'Web',
  description: PUBLIC_BUSINESS.serviceLine,
  offers: STRUCTURED_OFFERS,
  contactPoint: {
    '@type': 'ContactPoint',
    contactType: 'customer support',
    email: PUBLIC_BUSINESS.email,
    areaServed: PUBLIC_BUSINESS.country,
  },
}

export function PublicChrome({ children, active }: Props) {
  const { accessToken, authRequired } = useAuth()

  useEffect(() => {
    const id = window.location.hash.replace('#', '')
    if (!id) return
    const t = window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ block: 'start' })
    }, 50)
    return () => window.clearTimeout(t)
  }, [])

  const navClass = (key: PublicNavKey) =>
    active === key ? 'store-nav-link store-nav-link--active' : 'store-nav-link'

  return (
    <div className="store">
      <header className="store-head">
        <div className="store-head-inner">
          <a href="/" className="store-logo" onClick={onNav('/')}>
            {PUBLIC_BUSINESS.name}
          </a>
          <nav className="store-head-nav store-head-nav--main" aria-label="Main">
            <a href="/" className={navClass('home')} onClick={onNav('/')}>
              Home
            </a>
            <a href="/plans" className={navClass('pricing')} onClick={onNav('/plans')}>
              Pricing
            </a>
            <a href="/contact" className={navClass('contact')} onClick={onNav('/contact')}>
              Contact
            </a>
            <a href="/terms" className={navClass('terms')} onClick={onNav('/terms')}>
              Terms
            </a>
            <a href="/privacy" className={navClass('privacy')} onClick={onNav('/privacy')}>
              Privacy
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
        <p className="store-foot-copy">
          Contact:{' '}
          <a href={`mailto:${PUBLIC_BUSINESS.email}`}>{PUBLIC_BUSINESS.email}</a>
        </p>
      </footer>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
      />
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