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

const PLAN_RANK: Record<PlanBadge, number> = {
  Plus: 1,
  Pro: 2,
  Premium: 3,
}

/** Smallest paid plan that unlocks something still locked below the upgrade divider (uvacha / modes). */
export function upgradeSectionUnlockPlan(ent: Entitlements): PlanBadge | null {
  const locks = filterLockState(ent)
  const needed: PlanBadge[] = []
  if (locks.uvacha) needed.push(PLAN_FOR_FEATURE.uvacha)
  if (locks.confusion) needed.push(PLAN_FOR_FEATURE.confusion)
  if (locks.numbering) needed.push(PLAN_FOR_FEATURE.numbering)
  if (needed.length === 0) return null
  return [...needed].sort((a, b) => PLAN_RANK[a] - PLAN_RANK[b])[0]!
}

export function upgradeDividerLabel(ent: Entitlements): string {
  const plan = upgradeSectionUnlockPlan(ent)
  if (!plan) return 'Upgrade to unlock'
  return `Upgrade to ${plan} to unlock`
}

export function filterIncludedBanner(ent: Entitlements): string {
  if (isTopPracticePlan(ent)) {
    return 'Premium — all filters below are included.'
  }
  if (ent.trial.active) {
    return 'Trial — speakers, numbering, and hard ślokas on chapters 1–5.'
  }
  const name = ent.planName.trim() || ent.planId
  if (hasLockedFilters(ent)) {
    const next = upgradeSectionUnlockPlan(ent)
    if (next) {
      return `${name} plan — ${upgradeDividerLabel(ent).toLowerCase()}.`
    }
    if (filterLockState(ent).chapters) {
      return `${name} plan — chapters 6–18 need Plus or higher.`
    }
  }
  return `${name} — included filters below.`
}