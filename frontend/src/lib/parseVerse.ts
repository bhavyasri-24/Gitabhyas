import { toTelugu } from './toTelugu'
import { speakerFromUvachaDev } from './uvachaSpeaker'
import type { ParsedVerse, VerseRaw } from './types'

const UVACHA_LINE_END_RE = /उवाच\s*$/u
const UVACHA_PREFIX_RE = /^(.*?उवाच)\s*/u

/** Speaker-only line (no śloka text). Handles e.g. `श्री भगवानुवाच` where `ु` is on `न`, not ` उवाच`. */
function isUvachaOnlyLine(line: string): boolean {
  const t = line.trim()
  if (!t) return false
  if (UVACHA_LINE_END_RE.test(t)) return true
  // Attribution only — no pada danda on this line
  if (t.includes('।') || t.includes('॥')) return false
  if (/वाच\s*$/u.test(t) && t.length <= 64) return true
  return false
}
const VERSE_REF_RE = /।।\s*\d+\.\d+\s*।।\s*$/u
const TRAILING_DANDA_RE = /[।॥]+\s*$/u
/** Single danda that is not part of a double danda. */
const SINGLE_DANDA_RE = /(?<!।)।(?!।)/u

function cleanPada(line: string): string {
  return line
    .replace(VERSE_REF_RE, '')
    .replace(TRAILING_DANDA_RE, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function fromPadas(
  raw: VerseRaw,
  uvachaDev: string | null,
  pada1Dev: string,
  pada2Dev: string,
  displayLines?: string[],
): ParsedVerse | null {
  const pada1 = cleanPada(pada1Dev)
  const pada2 = cleanPada(pada2Dev)
  if (!pada1 || !pada2) return null
  const uvachaTrim = uvachaDev?.trim() ?? null
  return {
    chapter: raw.chapter_number,
    verse: raw.verse_number,
    verseOrder: raw.verse_order,
    uvacha: uvachaTrim ? toTelugu(uvachaTrim) : null,
    speakerAtHeading: uvachaTrim ? speakerFromUvachaDev(uvachaTrim) : undefined,
    pada1: toTelugu(pada1),
    pada2: toTelugu(pada2),
    displayLines,
    transliteration: raw.transliteration?.trim() || undefined,
  }
}

function fromFourLineBody(raw: VerseRaw, uvachaDev: string | null, body: string[]): ParsedVerse | null {
  const displayLines = body.map((line) => toTelugu(cleanPada(line)))
  const pada1Dev = `${body[0]!} ${body[1]!}`
  const pada2Dev = `${body[2]!} ${body[3]!}`
  return fromPadas(raw, uvachaDev, pada1Dev, pada2Dev, displayLines)
}

/** Split one compacted line: optional uvacha + pada1। + pada2॥ref */
function parseCompactLine(raw: VerseRaw, line: string): ParsedVerse | null {
  let rest = line
  let uvachaDev: string | null = null
  const uv = rest.match(UVACHA_PREFIX_RE)
  if (uv) {
    uvachaDev = uv[1] ?? null
    rest = rest.slice(uv[0].length)
  }

  const danda = rest.search(SINGLE_DANDA_RE)
  if (danda < 0) return null

  const pada1Dev = rest.slice(0, danda)
  const pada2Dev = rest.slice(danda + 1)
  return fromPadas(raw, uvachaDev, pada1Dev, pada2Dev)
}

/** Split raw Devanagari `text` into uvacha + two padas; convert to Telugu. */
export function parseVerse(raw: VerseRaw): ParsedVerse | null {
  const lines = raw.text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean)

  if (lines.length === 0) return null

  if (lines.length === 1) {
    return parseCompactLine(raw, lines[0]!)
  }

  let uvachaDev: string | null = null
  const body: string[] = []

  for (const line of lines) {
    if (body.length === 0 && isUvachaOnlyLine(line)) {
      uvachaDev = line
      continue
    }
    body.push(line)
  }

  while (body.length > 0 && isUvachaOnlyLine(body[0]!)) {
    uvachaDev = uvachaDev ? `${uvachaDev} ${body[0]}` : body[0]!
    body.shift()
  }

  if (body.length === 4) {
    return fromFourLineBody(raw, uvachaDev, body)
  }

  if (body.length === 2) {
    return fromPadas(raw, uvachaDev, body[0]!, body[1]!)
  }

  if (body.length > 2) {
    const mid = Math.floor(body.length / 2)
    return fromPadas(raw, uvachaDev, body.slice(0, mid).join(' '), body.slice(mid).join(' '))
  }

  if (body.length === 1) {
    const compact = parseCompactLine(raw, body[0]!)
    if (!compact) return null
    if (uvachaDev && !compact.uvacha) {
      return { ...compact, uvacha: toTelugu(uvachaDev.trim()) }
    }
    return compact
  }

  return null
}

export function parseAllVerses(raw: VerseRaw[]): ParsedVerse[] {
  const out: ParsedVerse[] = []
  for (const row of raw) {
    const parsed = parseVerse(row)
    if (parsed) out.push(parsed)
  }
  return out
}

/** First N whitespace-separated words of a pada (Ask hint). */
export function firstWords(pada: string, count = 2): string {
  const words = pada.trim().split(/\s+/).filter(Boolean)
  return words.slice(0, count).join(' ')
}
