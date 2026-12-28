import type { MeResponse } from '../../api/me'

export type PlanTagTone = 'success' | 'pending' | 'neutral' | 'submitted'

/** Pill color by plan tier only (not payment/subscription state). */
export function planTagTone(planId: string): PlanTagTone {
  switch (planId) {
    case 'PREMIUM':
      return 'success'
    case 'PRO':
      return 'submitted'
    case 'PLUS':
      return 'pending'
    default:
      return 'neutral'
  }
}

export function formatProfileDate(iso: string | null | undefined): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function planExpiresOn(me: MeResponse): string | null {
  if (me.trial.active && me.trial.ends_at) {
    return formatProfileDate(me.trial.ends_at)
  }
  if (me.plan.id === 'FREE') return null
  return formatProfileDate(me.subscription.access_ends_at)
}