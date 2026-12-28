import type { PracticeFilters, UvachaSpeaker } from './types'
import { cardKey, type PracticeCard } from './practiceDeck'
import { deckFilterSettingsKey, defaultPracticeFilters } from './practiceFilters'

const FILTERS_STORAGE_KEY = 'gitabhyas.practice.filters.v1'
const SESSION_STORAGE_KEY = 'gitabhyas.practice.session.v1'

const UVACHA_SPEAKERS = new Set<UvachaSpeaker>([
  'dhritarashtra',
  'sanjaya',
  'arjuna',
  'bhagavan',
  'other',
])

export function practiceDeckSettingsKey(
  filters: PracticeFilters,
  poolLength: number,
): string {
  return `${deckFilterSettingsKey(filters)}|${poolLength}`
}

function parseChapterList(raw: unknown): number[] | null {
  if (!Array.isArray(raw)) return null
  const nums = raw.filter((n): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 18)
  return nums.length ? [...new Set(nums)].sort((a, b) => a - b) : null
}

function parseUvachas(raw: unknown): UvachaSpeaker[] | null {
  if (!Array.isArray(raw)) return null
  const list = raw.filter((u): u is UvachaSpeaker => typeof u === 'string' && UVACHA_SPEAKERS.has(u as UvachaSpeaker))
  return list
}

function parsePadas(raw: unknown): ('pada1' | 'pada2')[] | null {
  if (!Array.isArray(raw)) return null
  const slots = raw.filter((p): p is 'pada1' | 'pada2' => p === 'pada1' || p === 'pada2')
  return slots.length ? [...new Set(slots)] : null
}

export function parseStoredFilters(raw: unknown): PracticeFilters | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  const chapters = parseChapterList(o.chapters)
  const uvachas = parseUvachas(o.uvachas)
  const padas = parsePadas(o.padas)
  if (!chapters || uvachas === null || !padas) return null
  return {
    chapters,
    uvachas,
    padas,
    askByNumber: Boolean(o.askByNumber),
    confusionOnly: Boolean(o.confusionOnly),
  }
}

export function loadStoredFilters(): PracticeFilters | null {
  if (typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem(FILTERS_STORAGE_KEY)
    if (!raw) return null
    return parseStoredFilters(JSON.parse(raw))
  } catch {
    return null
  }
}

export function saveStoredFilters(filters: PracticeFilters): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(FILTERS_STORAGE_KEY, JSON.stringify(filters))
  } catch {
    /* quota / private mode */
  }
}

export type StoredPracticeSession = {
  deckKey: string
  queue: PracticeCard[]
  total: number
  currentCard: PracticeCard | null
}

function parsePracticeCard(raw: unknown): PracticeCard | null {
  if (!raw || typeof raw !== 'object') return null
  const o = raw as Record<string, unknown>
  if (typeof o.verseOrder !== 'number' || !Number.isInteger(o.verseOrder)) return null
  if (o.pada !== 'pada1' && o.pada !== 'pada2') return null
  return { verseOrder: o.verseOrder, pada: o.pada }
}

export function loadStoredSession(): StoredPracticeSession | null {
  if (typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY)
    if (!raw) return null
    const o = JSON.parse(raw) as Record<string, unknown>
    if (typeof o.deckKey !== 'string' || typeof o.total !== 'number') return null
    if (!Array.isArray(o.queue)) return null
    const queue = o.queue.map(parsePracticeCard).filter((c): c is PracticeCard => c !== null)
    const currentCard = parsePracticeCard(o.currentCard)
    return {
      deckKey: o.deckKey,
      queue,
      total: o.total,
      currentCard,
    }
  } catch {
    return null
  }
}

export function saveStoredSession(session: StoredPracticeSession | null): void {
  if (typeof localStorage === 'undefined') return
  try {
    if (!session) {
      localStorage.removeItem(SESSION_STORAGE_KEY)
      return
    }
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))
  } catch {
    /* quota / private mode */
  }
}

export function initialPracticeFilters(): PracticeFilters {
  return loadStoredFilters() ?? defaultPracticeFilters()
}

export function sanitizeSessionForDeck(
  session: StoredPracticeSession,
  allCards: PracticeCard[],
): StoredPracticeSession {
  const allowed = new Set(allCards.map(cardKey))
  const queue = session.queue.filter((c) => allowed.has(cardKey(c)))
  const currentCard =
    session.currentCard && allowed.has(cardKey(session.currentCard))
      ? session.currentCard
      : null
  return {
    deckKey: session.deckKey,
    queue,
    total: allCards.length,
    currentCard,
  }
}