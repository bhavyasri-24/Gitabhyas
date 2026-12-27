import { PUBLIC_BUSINESS } from './siteBusiness'
import { PRICING_SUMMARY_LINE } from './sitePlans'
import { onNav } from './PublicChrome'

type Props = {
  /** Larger title for dedicated pages (pricing, contact). */
  pageTitle?: string
}

export function BusinessOverview({ pageTitle }: Props) {
  return (
    <section className="store-business-overview" aria-label="Business information">
      {pageTitle ? <h1 className="store-page-title">{pageTitle}</h1> : null}
      <dl className="store-business-dl">
        <div>
          <dt>Business / product</dt>
          <dd>
            {PUBLIC_BUSINESS.name} — {PUBLIC_BUSINESS.productType}
          </dd>
        </div>
        <div>
          <dt>Service</dt>
          <dd>{PUBLIC_BUSINESS.serviceLine}</dd>
        </div>
        <div>
          <dt>Pricing</dt>
          <dd>
            {PRICING_SUMMARY_LINE}{' '}
            <a href="/plans" onClick={onNav('/plans')}>
              View pricing page
            </a>
          </dd>
        </div>
        <div>
          <dt>Contact</dt>
          <dd>
            <a href={`mailto:${PUBLIC_BUSINESS.email}`}>{PUBLIC_BUSINESS.email}</a>
          </dd>
        </div>
        <div>
          <dt>Access</dt>
          <dd>{PUBLIC_BUSINESS.otpNote}</dd>
        </div>
      </dl>
    </section>
  )
}