import type { Entitlements } from './entitlements'
import { hasFeature } from './entitlements'
import { PLAN_FOR_FEATURE } from './filterPlanUi'
import { UVACHA_SPEAKER_OPTIONS } from './uvachaSpeaker'
import type { ParsedVerse, PracticeFilters, UvachaSpeaker } from './types'
import type { PadaSlot } from './practiceDeck'
import { filterByChapters } from './verseOrder'

export const ALL_CHAPTER_NUMBERS = Array.from({ length: 18 }, (_, i) => i + 1)

export const FREE_CHAPTER_NUMBERS = [1, 2, 3, 4, 5] as const

export function defaultPracticeFilters(): PracticeFilters {
  return {
    chapters: [...FREE_CHAPTER_NUMBERS],
    uvachas: [],
    padas: ['pada1'],
    askByNumber: false,
    confusionOnly: false,
  }
}

/** Labels for toggles and active filter bar chips (no “on/off” — state is implied). */
export const FILTER_MODE_LABELS = {
  askByNumber: 'Numbering',
  confusionShow: 'Confusion slokas',
} as const

/** Short helper text shown under each filter heading in the sheet. */
export const FILTER_DESCRIPTIONS = {
  chapters: 'Choose which chapters your practice cards come from.',
  pada: 'First half of the verse (Pada 1), second half (Pada 2), or both.',
  uvachas:
    'All = every śloka in your chapters.\n Pick speakers = only their uvacha-opening ślokas.',
  askByNumber:
    'Ask shows chapter.verse only. All speakers = every śloka; specific speakers = numbered uvacha-heading ślokas only.',
  confusionOnly:
    'On Show: mark confusing ślokas in the 5-verse bar (★). Similar-sounding pairs appear below whenever your plan includes Hard ślokas.',
} as const

export function allowedChapterNumbers(maxChapter: number): number[] {
  return ALL_CHAPTER_NUMBERS.filter((ch) => ch <= maxChapter)
}

export function allChaptersSelected(chapters: number[], maxChapter: number): boolean {
  const allowed = allowedChapterNumbers(maxChapter)
  return (
    allowed.length > 0 &&
    chapters.length === allowed.length &&
    allowed.every((ch) => chapters.includes(ch))
  )
}

export function clampChaptersForEntitlements(
  chapters: number[],
  ent: Entitlements,
): number[] {
  const allowed = chapters.filter((ch) => ch >= 1 && ch <= ent.maxChapter)
  return allowed.length ? allowed.sort((a, b) => a - b) : [...FREE_CHAPTER_NUMBERS]
}

/** Apply plan limits to stored/user filters before building the deck. */
export function clampPracticeFilters(
  filters: PracticeFilters,
  ent: Entitlements,
): PracticeFilters {
  const chapters = clampChaptersForEntitlements(filters.chapters, ent)
  let uvachas = filters.uvachas
  if (uvachas.length > 0 && !hasFeature(ent, 'UVACHA')) {
    uvachas = []
  }
  let askByNumber = filters.askByNumber
  if (askByNumber && !hasFeature(ent, 'NUMBERING')) {
    askByNumber = false
  }
  let confusionOnly = filters.confusionOnly
  if (confusionOnly && !hasFeature(ent, 'CONFUSION')) {
    confusionOnly = false
  }
  return { ...filters, chapters, uvachas, askByNumber, confusionOnly }
}

export function applyPracticeFilters(
  verses: ParsedVerse[],
  filters: PracticeFilters,
  ent: Entitlements,
): ParsedVerse[] {
  let pool = filterByChapters(
    verses,
    clampChaptersForEntitlements(filters.chapters, ent),
  )

  if (filters.uvachas.length > 0 && hasFeature(ent, 'UVACHA')) {
    const set = new Set(filters.uvachas)
    pool = pool.filter(
      (v) =>
        v.effectiveSpeaker &&
        set.has(v.effectiveSpeaker) &&
        Boolean(v.uvacha?.trim()),
    )
  }

  if (
    filters.askByNumber &&
    hasFeature(ent, 'NUMBERING') &&
    filters.uvachas.length > 0 &&
    hasFeature(ent, 'UVACHA')
  ) {
    pool = pool.filter((v) => Boolean(v.uvacha?.trim()))
  }

  return pool
}

/** Number + uvacha speakers: ask by śloka ref, deck = uvacha-heading verses only. */
export function isUvachaNumberingMode(
  filters: PracticeFilters,
  ent: Entitlements,
): boolean {
  return (
    filters.askByNumber &&
    hasFeature(ent, 'NUMBERING') &&
    filters.uvachas.length > 0 &&
    hasFeature(ent, 'UVACHA')
  )
}

export function effectivePadaSlots(padas: PadaSlot[]): PadaSlot[] {
  if (padas.length === 0) return ['pada1']
  const out: PadaSlot[] = []
  if (padas.includes('pada1')) out.push('pada1')
  if (padas.includes('pada2')) out.push('pada2')
  return out.length ? out : ['pada1']
}

export function formatChapterSummary(chapters: number[], maxChapter: number): string {
  if (allChaptersSelected(chapters, maxChapter)) {
    return 'Ch - All'
  }
  const ch = [...chapters].sort((a, b) => a - b)
  if (ch.length === 0) return 'Ch - —'
  return `Ch - ${ch.join(', ')}`
}

export function formatUvachaSummary(uvachas: UvachaSpeaker[]): string | null {
  if (uvachas.length === 0) return null
  if (uvachas.length === 1) {
    return UVACHA_SPEAKER_OPTIONS.find((o) => o.id === uvachas[0])?.label ?? 'Speaker'
  }
  return `${uvachas.length} speakers`
}

export function formatPadaSummary(padas: PadaSlot[]): string {
  const slots = effectivePadaSlots(padas)
  const nums = slots.map((s) => (s === 'pada2' ? 2 : 1))
  return `Pada - ${nums.join(', ')}`
}

export type FilterSummaryPill = {
  id: string
  label: string
  /** Scope = chapters / pada / speakers; mode = optional practice toggles when enabled. */
  kind: 'scope' | 'mode'
}

/** Stable key for deck-changing filter fields (excludes confusion-only toggle). */
export function deckFilterSettingsKey(filters: PracticeFilters): string {
  return JSON.stringify({
    chapters: [...filters.chapters].sort((a, b) => a - b),
    uvachas: [...filters.uvachas].sort(),
    padas: [...filters.padas].sort(),
    askByNumber: filters.askByNumber,
  })
}

export function filtersSummaryPills(
  filters: PracticeFilters,
  ent: Entitlements,
): FilterSummaryPill[] {
  const pills: FilterSummaryPill[] = [
    {
      id: 'chapters',
      label: formatChapterSummary(filters.chapters, ent.maxChapter),
      kind: 'scope',
    },
    { id: 'pada', label: formatPadaSummary(filters.padas), kind: 'scope' },
  ]
  const uv = formatUvachaSummary(filters.uvachas)
  if (uv) pills.push({ id: 'uvacha', label: uv, kind: 'scope' })
  if (filters.askByNumber && hasFeature(ent, 'NUMBERING')) {
    pills.push({ id: 'number', label: FILTER_MODE_LABELS.askByNumber, kind: 'mode' })
  }
  if (filters.confusionOnly && hasFeature(ent, 'CONFUSION')) {
    pills.push({ id: 'confusion', label: FILTER_MODE_LABELS.confusionShow, kind: 'mode' })
  }
  return pills
}

/** @deprecated Use filtersSummaryPills for the filter bar UI */
export function filtersSummaryLine(
  filters: PracticeFilters,
  ent: Entitlements,
): string {
  return filtersSummaryPills(filters, ent)
    .map((p) => p.label)
    .join(' · ')
}

export type UpgradeReason =
  | 'chapter'
  | 'uvacha'
  | 'numbering'
  | 'confusion'
  | 'plans'

const UPGRADE_PLAN_BY_REASON: Partial<Record<UpgradeReason, keyof typeof PLAN_FOR_FEATURE>> = {
  chapter: 'chapters',
  uvacha: 'uvacha',
  confusion: 'confusion',
  numbering: 'numbering',
}

export function upgradeCopy(
  reason: UpgradeReason,
  ent?: Entitlements,
): {
  title: string
  body: string
  cta: string
} {
  const featureKey = UPGRADE_PLAN_BY_REASON[reason]
  const requiredPlan = featureKey ? PLAN_FOR_FEATURE[featureKey] : null
  const planLabel = ent?.planName?.trim() || ent?.planId || 'Free'

  switch (reason) {
    case 'chapter':
      return {
        title: 'Chapters 6–18',
        body:
          ent?.planId && ent.planId !== 'FREE'
            ? `You're on ${planLabel}. All 18 chapters are on Plus (₹20/mo) or higher.`
            : 'Free practice covers chapters 1–5. Unlock the full Gita with Plus (₹20/mo) or higher.',
        cta: requiredPlan ? `View ${requiredPlan} plans` : 'View plans',
      }
    case 'uvacha':
      return {
        title: 'Practice by speaker',
        body:
          ent?.planId === 'PLUS'
            ? `You're on Plus. Speaker filters are on Pro (₹50/mo).`
            : ent?.planId && ent.planId !== 'FREE'
              ? `You're on ${planLabel}. Speaker filters need Pro (₹50/mo) or higher.`
              : 'Filter by Dhritarashtra, Sanjaya, Arjuna, or Bhagavan. Included in Pro (₹50/mo).',
        cta: requiredPlan ? `Upgrade to ${requiredPlan}` : 'View plans',
      }
    case 'numbering':
      return {
        title: 'Ask by śloka number',
        body:
          ent?.planId === 'PRO'
            ? `You're on Pro. Exam-style numbering is on Premium (₹80/mo).`
            : ent?.planId && ent.planId !== 'FREE' && ent.planId !== 'PREMIUM'
              ? `You're on ${planLabel}. Numbering is on Premium (₹80/mo).`
              : 'Get hints as chapter.verse numbers (exam style). Included in Premium (₹80/mo).',
        cta: requiredPlan ? `Upgrade to ${requiredPlan}` : 'View plans',
      }
    case 'confusion':
      return {
        title: 'Confusion ślokas',
        body:
          ent?.planId === 'PLUS'
            ? `You're on Plus. Confusion ślokas are on Pro (₹50/mo) or higher.`
            : ent?.planId && ent.planId !== 'FREE'
              ? `You're on ${planLabel}. This filter needs Pro (₹50/mo) or higher.`
              : 'Similar-sounding groups in Show. Included in Pro (₹50/mo) and above.',
        cta: requiredPlan ? `Upgrade to ${requiredPlan}` : 'View plans',
      }
    default:
      return {
        title: 'Upgrade practice',
        body:
          ent?.planId && ent.planId !== 'FREE'
            ? `You're on ${planLabel}. Move up for more chapters, speakers, śloka modes, and numbering.`
            : 'Plus, Pro, and Premium — chapters, speakers, hard ślokas, and exam numbering.',
        cta: 'View plans',
      }
  }
}