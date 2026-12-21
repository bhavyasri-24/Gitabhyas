import { firstWords } from './parseVerse'
import type { AskRound, PadaChoice, ParsedVerse } from './types'

export const FREE_MAX_CHAPTER = 5
export const SHOW_WINDOW = 5

export function filterByChapters(
  verses: ParsedVerse[],
  chapters: number[],
): ParsedVerse[] {
  const set = new Set(chapters)
  return verses.filter((v) => set.has(v.chapter))
}

export function pickRandom<T>(items: T[]): T | null {
  if (items.length === 0) return null
  return items[Math.floor(Math.random() * items.length)]!
}

export function resolvePada(
  choice: PadaChoice,
): 'pada1' | 'pada2' {
  if (choice === 'both') {
    return Math.random() < 0.5 ? 'pada1' : 'pada2'
  }
  return choice
}

export function buildAsk(
  verse: ParsedVerse,
  choice: PadaChoice,
): AskRound {
  const pada = resolvePada(choice)
  return buildAskForPada(verse, pada)
}

export function buildAskByNumber(verse: ParsedVerse, pada: 'pada1' | 'pada2'): AskRound {
  return {
    verse,
    pada,
    askText: `${verse.chapter}.${verse.verse}`,
    wordCount: 2,
    maxWords: 2,
    askStyle: 'number',
  }
}

/** True when this śloka has its own uvacha heading (speaker block start). */
export function isUvachaHeadingVerse(verse: ParsedVerse): boolean {
  return Boolean(verse.uvacha?.trim())
}

/** Uvacha heading text only when this śloka starts a block (has `verse.uvacha`). */
export function uvachaHeadingOnVerse(verse: ParsedVerse): string {
  return verse.uvacha?.trim() ?? ''
}

/**
 * Word-hint rounds: numbering ref | uvacha line + 1w | default 2w (within speaker filters).
 */
export function buildPracticeRound(
  verse: ParsedVerse,
  pada: 'pada1' | 'pada2',
  mode: 'default' | 'uvacha' | 'number',
): AskRound {
  if (mode === 'number') {
    return buildAskByNumber(verse, pada)
  }
  // Uvacha is sung with pada 1 only; pada-2 cards are always plain word hints.
  if (mode === 'uvacha' && pada === 'pada1' && isUvachaHeadingVerse(verse)) {
    return buildAskForUvachaPada(verse, pada, 1)
  }
  return buildAskForPada(verse, pada, 2)
}

/** Speaker + 1 word first; Next word adds more pada words (starts at 1, not 2). */
export function buildAskForUvachaPada(
  verse: ParsedVerse,
  pada: 'pada1' | 'pada2',
  wordCount = 1,
): AskRound {
  const text = pada === 'pada1' ? verse.pada1 : verse.pada2
  const words = text.trim().split(/\s+/).filter(Boolean)
  const count = Math.min(Math.max(1, wordCount), words.length)
  const padaPart = firstWords(text, count)
  const heading = uvachaHeadingOnVerse(verse)
  return {
    verse,
    pada,
    askText: padaPart,
    wordCount: count,
    maxWords: words.length,
    askStyle: 'uvacha',
    uvachaLine: heading || null,
  }
}

export function buildAskForPada(
  verse: ParsedVerse,
  pada: 'pada1' | 'pada2',
  wordCount = 2,
): AskRound {
  const text = pada === 'pada1' ? verse.pada1 : verse.pada2
  const words = text.trim().split(/\s+/).filter(Boolean)
  const count = Math.min(Math.max(2, wordCount), words.length)
  return {
    verse,
    pada,
    askText: firstWords(text, count),
    wordCount: count,
    maxWords: words.length,
    askStyle: 'default',
  }
}

/**
 * Show window: up to `SHOW_WINDOW` consecutive verses by `verse_order`,
 * never past `maxChapter` (free = 5 → never chapter 6+).
 */
export function showWindow(
  allSorted: ParsedVerse[],
  startOrder: number,
  maxChapter: number = FREE_MAX_CHAPTER,
  limit: number = SHOW_WINDOW,
): ParsedVerse[] {
  const startIdx = allSorted.findIndex((v) => v.verseOrder === startOrder)
  if (startIdx < 0) return []

  const out: ParsedVerse[] = []
  for (let i = startIdx; i < allSorted.length && out.length < limit; i++) {
    const v = allSorted[i]!
    if (v.chapter > maxChapter) break
    out.push(v)
  }
  return out
}

/** Verses sorted by global verse_order (stable practice corpus). */
export function sortByOrder(verses: ParsedVerse[]): ParsedVerse[] {
  return [...verses].sort((a, b) => a.verseOrder - b.verseOrder)
}
