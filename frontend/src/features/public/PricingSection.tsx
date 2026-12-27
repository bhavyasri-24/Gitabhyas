import type { SitePlan, SitePlanId } from './sitePlans'
import {
  PLAN_FEATURE_ROWS,
  PRICING_BILLING_NOTE,
  PRICING_SUMMARY_LINE,
  SITE_PLANS,
} from './sitePlans'
import { PUBLIC_BUSINESS } from './siteBusiness'
import { onNav } from './PublicChrome'

type Props = {
  id?: string
  layout?: 'home' | 'page'
  showTitle?: boolean
  onPlanAction: (plan: SitePlan) => void
}

function cellMark(on: boolean) {
  return on ? '✓' : '—'
}

function planFlag(row: (typeof PLAN_FEATURE_ROWS)[number], id: SitePlanId): boolean {
  switch (id) {
    case 'FREE':
      return row.free
    case 'PLUS':
      return row.plus
    case 'PRO':
      return row.pro
    case 'PREMIUM':
      return row.premium
    default:
      return false
  }
}

export function PricingSection({
  id = 'plans',
  layout = 'home',
  showTitle = true,
  onPlanAction,
}: Props) {
  const showCompare = layout === 'page'

  return (
    <section className="store-section" id={id}>
      {showTitle ? <h2>Plans &amp; pricing</h2> : null}
      <p className="store-section-lead">{PRICING_SUMMARY_LINE}</p>

      <div className={`store-plans${showCompare ? ' store-plans--pricing-page' : ''}`}>
        {SITE_PLANS.map((p) => (
          <article
            key={p.id}
            className={'store-plan' + (p.featured ? ' store-plan--featured' : '')}
          >
            {p.badge ? <span className="store-plan-ribbon">{p.badge}</span> : null}
            <div className="store-plan-top">
              <h3 className="store-plan-name">{p.name}</h3>
            </div>
            <p className="store-plan-price">
              {p.priceLabel}
              <span className="store-plan-period">{p.period}</span>
            </p>
            <ul className="store-plan-features">
              {p.points.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <button
              type="button"
              className={
                'store-btn store-btn-primary' +
                (p.featured ? ' store-btn-primary--featured' : '')
              }
              onClick={() => onPlanAction(p)}
            >
              {p.cta}
            </button>
          </article>
        ))}
      </div>

      <p className="store-pricing-note">
        {PRICING_BILLING_NOTE}{' '}
        <a href="/terms#refunds" onClick={onNav('/terms#refunds')}>
          Read policy
        </a>
        {' · '}
        <a href={`mailto:${PUBLIC_BUSINESS.email}`}>{PUBLIC_BUSINESS.email}</a>
      </p>

      {showCompare ? (
        <div
          className="store-table-wrap store-table-wrap--compare"
          role="region"
          aria-label="Compare plans"
        >
          <table className="store-table store-table--compare">
            <caption>Compare what&apos;s included in each plan</caption>
            <thead>
              <tr>
                <th scope="col">Feature</th>
                {SITE_PLANS.map((p) => (
                  <th key={p.id} scope="col">
                    {p.name}
                    <span className="store-table-col-price">
                      {p.priceInr > 0 ? `${p.priceLabel}/mo` : p.priceLabel}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PLAN_FEATURE_ROWS.map((row) => (
                <tr key={row.label}>
                  <th scope="row">{row.label}</th>
                  {SITE_PLANS.map((p) => (
                    <td key={p.id} className="store-table-check">
                      {cellMark(planFlag(row, p.id))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  )
}