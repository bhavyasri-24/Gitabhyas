/** Business facts — same on every public page (payment / compliance review). */
export const PUBLIC_BUSINESS = {
  name: 'Gitabhyas',
  email: 'gitabhyas@gmail.com',
  /** Optional. Leave empty for email-only support; add +91… before Cashfree if they require phone on site. */
  phone: '' as string,
  country: 'India',
  currency: 'INR',
  productType: 'Subscription web application',
  serviceLine:
    'Bhagavad Gita recitation practice: short hints (Ask), optional next word, and śloka context (Show). Monthly subscriptions unlock more chapters and practice modes.',
  otpNote:
    'Mobile OTP sign-in is required only to use practice and paid checkout. This website, pricing, and legal pages are public without login.',
  lastUpdated: '27 December 2026',
  supportHours: 'Monday–Friday, 10:00–18:00 IST (Indian business days)',
  responseTime: 'We aim to reply within 2 business days.',
} as const

export const CONTACT_TOPICS = [
  {
    title: 'Account & sign-in',
    text: 'Mobile OTP login, profile updates, or trouble accessing practice.',
  },
  {
    title: 'Billing & plans',
    text: 'Subscriptions, upgrades, receipts, or questions about Plus, Pro, and Premium.',
  },
  {
    title: 'Cancellation & refunds',
    text: 'How to cancel renewal and what happens at the end of your billing period.',
  },
  {
    title: 'Product feedback',
    text: 'Practice experience, bugs, or suggestions for Gitabhyas.',
  },
] as const