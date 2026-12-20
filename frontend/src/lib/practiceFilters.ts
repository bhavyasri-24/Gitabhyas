import type { Entitlements } from './entitlements'
import { hasFeature } from './entitlements'
import { UVACHA_SPEAKER_OPTIONS } from './uvachaSpeaker'
import type { ParsedVerse, PracticeFilters, UvachaSpeaker } from './types'
import type { PadaSlot } from './practiceDeck'
import { filterByChapters } from './verseOrder'

const CONFUSION_VERSE_ORDERS = new Set<number>()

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

/** Short helper text shown under each filter heading in the sheet. */
export const FILTER_DESCRIPTIONS = {
  chapters: 'Choose which chapters your practice cards come from.',
  chaptersLocked: 'Chapters 6–18 need an upgrade. Tap a locked number to learn more.',
  pada: 'First half of the verse (Pada 1), second half (Pada 2), or both.',
  uvachas:
    'All = all ślokas (uvacha headings get uvacha + 1 word; others 2 words). Pick speakers = only those speakers’ uvacha-opening ślokas.',
  askByNumber:
    'Ask shows chapter.verse only. All speakers = every śloka; specific speakers = numbered uvacha-heading ślokas only.',
  confusionOnly: 'Hard śloka list — coming soon.',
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

  if (filters.confusionOnly && hasFeature(ent, 'CONFUSION')) {
    if (CONFUSION_VERSE_ORDERS.size > 0) {
      pool = pool.filter((v) => CONFUSION_VERSE_ORDERS.has(v.verseOrder))
    }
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
  const ch = [...chapters].sort((a, b) => a - b)
  if (ch.length === 0) return '—'
  if (
    ch.length === FREE_CHAPTER_NUMBERS.length &&
    FREE_CHAPTER_NUMBERS.every((c) => ch.includes(c))
  ) {
    return 'Ch 1–5'
  }
  if (allChaptersSelected(chapters, maxChapter) && maxChapter >= 18) {
    return 'Ch 1–18'
  }
  if (ch.length <= 4) return `Ch ${ch.join(', ')}`
  return `${ch.length} chapters`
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
  if (slots.length === 2) return 'Pada 1+2'
  return slots[0] === 'pada2' ? 'Pada 2' : 'Pada 1'
}

export type FilterSummaryPill = {
  id: string
  label: string
}

export function filtersSummaryPills(
  filters: PracticeFilters,
  ent: Entitlements,
): FilterSummaryPill[] {
  const pills: FilterSummaryPill[] = [
    { id: 'chapters', label: formatChapterSummary(filters.chapters, ent.maxChapter) },
    { id: 'pada', label: formatPadaSummary(filters.padas) },
  ]
  const uv = formatUvachaSummary(filters.uvachas)
  if (uv) pills.push({ id: 'uvacha', label: uv })
  if (filters.askByNumber && hasFeature(ent, 'NUMBERING')) {
    pills.push({ id: 'number', label: 'Number on' })
  }
  if (filters.confusionOnly && hasFeature(ent, 'CONFUSION')) {
    pills.push({ id: 'hard', label: 'Hard on' })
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

export function upgradeCopy(reason: UpgradeReason): {
  title: string
  body: string
  cta: string
} {
  switch (reason) {
    case 'chapter':
      return {
        title: 'Chapters 6–18',
        body: 'Free practice covers chapters 1–5. Unlock the full Gita with the Chapters plan (₹20/mo) or higher.',
        cta: 'View plans',
      }
    case 'uvacha':
      return {
        title: 'Practice by speaker',
        body: 'Filter by Dhritarashtra, Sanjaya, Arjuna, or Bhagavan. Start a free 3-day trial (chapters 1–5) or subscribe to Pro.',
        cta: 'Start 3-day trial',
      }
    case 'numbering':
      return {
        title: 'Ask by śloka number',
        body: 'Get hints as chapter.verse numbers (exam style). Try free for 3 days or unlock with Pro.',
        cta: 'Start 3-day trial',
      }
    case 'confusion':
      return {
        title: 'Hard ślokas',
        body: 'Focused practice on your hardest ślokas. Coming soon on the Confusion plan.',
        cta: 'View plans',
      }
    default:
      return {
        title: 'Upgrade practice',
        body: 'Choose a plan for all chapters, speakers, numbering, and hard ślokas.',
        cta: 'View plans',
      }
  }
}