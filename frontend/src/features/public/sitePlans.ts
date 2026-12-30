/** Public pricing copy — homepage, /plans, and payment-provider verification. */
export type SitePlanId = 'FREE' | 'PLUS' | 'PRO' | 'PREMIUM'

export type SitePlan = {
  id: SitePlanId
  name: string
  priceInr: number
  priceLabel: string
  period: string
  badge: string | null
  featured: boolean
  summary: string
  points: readonly string[]
  cta: string
}

export const SITE_PLANS: readonly SitePlan[] = [
  {
    id: 'FREE',
    name: 'Free',
    priceInr: 0,
    priceLabel: '₹0',
    period: 'Free tier',
    badge: null,
    featured: false,
    summary: 'Chapters 1–5; core Ask, Next word, and Show practice',
    points: ['Chapters 1–5', 'Ask · Next word · Show'],
    cta: 'Get started',
  },
  {
    id: 'PLUS',
    name: 'Plus',
    priceInr: 20,
    priceLabel: '₹20',
    period: '/month',
    badge: null,
    featured: false,
    summary: 'All 18 chapters; same core practice flow',
    points: ['Chapters 1–18', 'Ask · Next word · Show'],
    cta: 'Subscribe',
  },
  {
    id: 'PRO',
    name: 'Pro',
    priceInr: 50,
    priceLabel: '₹50',
    period: '/month',
    badge: 'Most popular',
    featured: true,
    summary: 'Plus + speaker (uvacha) filters + similar-sounding ślokas',
    points: [
      'Chapters 1–18',
      'Ask · Next word · Show',
      'Practice by speaker (uvacha)',
      'Similar-sounding ślokas',
    ],
    cta: 'Subscribe',
  },
  {
    id: 'PREMIUM',
    name: 'Premium',
    priceInr: 80,
    priceLabel: '₹80',
    period: '/month',
    badge: null,
    featured: false,
    summary: 'All Pro features plus Ask by chapter.verse number (exam-style)',
    points: [
      'Chapters 1–18',
      'Ask · Next word · Show',
      'Practice by speaker (uvacha)',
      'Similar-sounding ślokas',
      'Ask by śloka number',
    ],
    cta: 'Subscribe',
  },
] as const

export type PlanFeatureRow = {
  label: string
  free: boolean
  plus: boolean
  pro: boolean
  premium: boolean
}

/** Feature comparison (typical SaaS pricing table below cards). */
export const PLAN_FEATURE_ROWS: readonly PlanFeatureRow[] = [
  {
    label: 'Chapters 1–5 practice',
    free: true,
    plus: true,
    pro: true,
    premium: true,
  },
  {
    label: 'Chapters 6–18',
    free: false,
    plus: true,
    pro: true,
    premium: true,
  },
  {
    label: 'Ask · Next word · Show',
    free: true,
    plus: true,
    pro: true,
    premium: true,
  },
  {
    label: 'Practice by speaker (uvacha)',
    free: false,
    plus: false,
    pro: true,
    premium: true,
  },
  {
    label: 'Similar-sounding ślokas',
    free: false,
    plus: false,
    pro: true,
    premium: true,
  },
  {
    label: 'Ask by śloka number',
    free: false,
    plus: false,
    pro: false,
    premium: true,
  },
] as const

export const PRICING_SUMMARY_LINE =
  'Monthly plans in Indian rupees (INR). Taxes as applicable at checkout.'

/** In-app /plans hero line (scrolls with content). */
export const PLANS_APP_TAGLINE = {
  prefix: 'One subscription.',
  emphasis: 'Access to everything.',
} as const

export const PRICING_BILLING_NOTE =
  'Paid plans renew every month until you cancel. You keep access through the period you already paid for. See cancellation and refunds in our Terms.'