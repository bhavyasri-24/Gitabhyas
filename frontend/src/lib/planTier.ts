import type { CheckoutPlanId } from '../api/billing'

const TIER: Record<CheckoutPlanId, number> = {
  PLUS: 1,
  PRO: 2,
  PREMIUM: 3,
}

export function planTier(planId: string): number {
  return TIER[planId as CheckoutPlanId] ?? 0
}

export function isPaidPlanId(planId: string): planId is CheckoutPlanId {
  return planId === 'PLUS' || planId === 'PRO' || planId === 'PREMIUM'
}

/** True when target is same or lower tier than current paid plan. */
export function isSameOrLowerPlan(currentPlanId: string, targetPlanId: CheckoutPlanId): boolean {
  const cur = isPaidPlanId(currentPlanId) ? planTier(currentPlanId) : 0
  if (cur === 0) return false
  return planTier(targetPlanId) <= cur
}

export function downgradeBlockMessage(targetName: string): string {
  return `You already have the features of ${targetName} in your current plan.`
}