import type { Entitlements } from './entitlements'
import { hasFeature } from './entitlements'
import { HARD_SLOKAS_UPCOMING } from './featureFlags'

export type PlanBadge = 'Plus' | 'Pro' | 'Premium'

export type FilterLockState = {
  chapters: boolean
  uvacha: boolean
  confusion: boolean
  numbering: boolean
}

/** Lowest plan that unlocks each filter (matches backend plan_features). */
export const PLAN_FOR_FEATURE: Record<
  'chapters' | 'uvacha' | 'confusion' | 'numbering',
  PlanBadge
> = {
  chapters: 'Plus',
  uvacha: 'Pro',
  confusion: 'Pro',
  numbering: 'Premium',
}

export function filterLockState(ent: Entitlements): FilterLockState {
  return {
    chapters: ent.maxChapter < 18,
    uvacha: !hasFeature(ent, 'UVACHA'),
    confusion: !HARD_SLOKAS_UPCOMING && !hasFeature(ent, 'CONFUSION'),
    numbering: !hasFeature(ent, 'NUMBERING'),
  }
}

export function hasLockedFilters(ent: Entitlements): boolean {
  const locks = filterLockState(ent)
  return locks.chapters || locks.uvacha || locks.confusion || locks.numbering
}

/** Premium = all practice filters unlocked. */
export function isTopPracticePlan(ent: Entitlements): boolean {
  const locks = filterLockState(ent)
  return !locks.chapters && !locks.uvacha && !locks.confusion && !locks.numbering
}

export function lockedPlanBadge(
  key: keyof FilterLockState,
  ent: Entitlements,
): PlanBadge | undefined {
  if (!filterLockState(ent)[key]) return undefined
  return PLAN_FOR_FEATURE[key]
}

export function chaptersLockedHint(ent: Entitlements): string | null {
  if (!filterLockState(ent).chapters) return null
  return 'Chapters 6–18 need Plus (₹20/mo) or higher. Tap a locked chapter to learn more.'
}

export function filterIncludedBanner(ent: Entitlements): string {
  if (isTopPracticePlan(ent)) {
    return 'Premium — all filters below are included.'
  }
  if (ent.trial.active) {
    return 'Trial — speakers, numbering, and hard ślokas on chapters 1–5.'
  }
  return 'Included in your current plan'
}