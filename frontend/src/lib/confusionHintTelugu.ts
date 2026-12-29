import type { ParsedVerse } from './types'

function fallbackHintLine(hint: string): string {
  return hint.replace(/\*([^*]+)\*/g, '$1')
}

/** Fold IAST diacritics for loose match against corpus transliteration. */
export function normalizeIastToken(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/['']/g, '')
    .replace(/-/g, '')
    .replace(/ḥ/g, 'h')
    .replace(/ṃ/g, 'm')
    .replace(/ṅ/g, 'n')
}

function iastWordMatch(hintWord: string, translitWord: string): boolean {
  const a = normalizeIastToken(hintWord)
  const b = normalizeIastToken(translitWord)
  if (!a || !b) return false
  if (a === b || a.startsWith(b) || b.startsWith(a)) return true
  const stem = (s: string) => s.replace(/[aeiouh]+$/, '')
  const as = stem(a)
  const bs = stem(b)
  return as.length >= 6 && bs.length >= 6 && as === bs
}

function findHintWordStart(translitWords: string[], hintWords: string[]): number {
  if (!hintWords.length) return -1
  for (let i = 0; i <= translitWords.length - hintWords.length; i++) {
    let ok = true
    for (let j = 0; j < hintWords.length; j++) {
      if (!iastWordMatch(hintWords[j]!, translitWords[i + j]!)) {
        ok = false
        break
      }
    }
    if (ok) return i
  }
  return -1
}

/** Map one curator IAST phrase to Telugu words from the matching verse pada. */
export function extractTeluguPhraseForHint(verse: ParsedVerse, hintPhrase: string): string | null {
  const translit = verse.transliteration?.trim()
  if (!translit) return null

  const lines = translit.split(/\n+/).map((l) => l.trim()).filter(Boolean)
  const firstLineWords = lines[0]?.split(/\s+/).filter(Boolean) ?? []
  const allWords = lines.join(' ').split(/\s+/).filter(Boolean)
  const hintWords = hintPhrase.trim().split(/\s+/).filter(Boolean)
  if (!hintWords.length) return null

  const start = findHintWordStart(allWords, hintWords)
  if (start < 0) return null

  const pada = start >= firstLineWords.length ? verse.pada2 : verse.pada1
  const padaStart =
    start >= firstLineWords.length ? start - firstLineWords.length : start
  const padaWords = pada.trim().split(/\s+/).filter(Boolean)
  const slice = padaWords.slice(padaStart, padaStart + hintWords.length)
  if (slice.length < hintWords.length) return null
  return slice.join(' ')
}

export function confusionHintLinesTelugu(
  verses: ParsedVerse[],
  hintLinesIast: string[],
): string[] {
  const sorted = [...verses].sort((a, b) => a.verseOrder - b.verseOrder)

  if (hintLinesIast.length === sorted.length) {
    return hintLinesIast.map((hint, i) => {
      const te = extractTeluguPhraseForHint(sorted[i]!, hint)
      return te ?? fallbackHintLine(hint)
    })
  }

  return hintLinesIast.map((hint) => {
    for (const v of sorted) {
      const te = extractTeluguPhraseForHint(v, hint)
      if (te) return te
    }
    return fallbackHintLine(hint)
  })
}