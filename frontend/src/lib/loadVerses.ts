import { loadVerseCorpusCached, prefetchVerseCorpus } from './verseCorpusCache'
import { parseAllVerses } from './parseVerse'
import { withEffectiveSpeakers } from './uvachaSpeaker'
import { sortByOrder } from './verseOrder'
import type { GitaScript, ParsedVerse, TeluguVerseRow, VerseRaw } from './types'

export { getVerseCorpusSync } from './verseCorpusCache'

const TELUGU_URL = '/data/verse_telugu.json'

function splitPadaByWordCounts(pada: string, counts: number[]): string[] {
  const words = pada.trim().split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let offset = 0
  for (const count of counts) {
    lines.push(words.slice(offset, offset + count).join(' '))
    offset += count
  }
  return lines
}

function mergeTeluguOverlay(
  verses: ParsedVerse[],
  telugu: TeluguVerseRow[],
): { verses: ParsedVerse[]; script: GitaScript } {
  const map = new Map(telugu.map((row) => [row.verse_order, row]))
  if (map.size === 0) {
    return { verses, script: 'devanagari' }
  }

  const merged = verses.map((v) => {
    const row = map.get(v.verseOrder)
    if (!row) return v
    let displayLines = v.displayLines
    if (displayLines?.length === 4) {
      const counts = displayLines.map((line) => line.trim().split(/\s+/).filter(Boolean).length)
      const p1 = splitPadaByWordCounts(row.pada1, counts.slice(0, 2))
      const p2 = splitPadaByWordCounts(row.pada2, counts.slice(2, 4))
      displayLines = [...p1, ...p2]
    }
    return {
      ...v,
      uvacha: row.uvacha ?? v.uvacha,
      pada1: row.pada1,
      pada2: row.pada2,
      displayLines,
    }
  })

  const freeOrders = merged.filter((v) => v.chapter <= 5).map((v) => v.verseOrder)
  const teluguCoversFree =
    freeOrders.length > 0 && freeOrders.every((order) => map.has(order))
  const script: GitaScript = teluguCoversFree ? 'telugu' : 'devanagari'
  return { verses: merged, script }
}

async function fetchVerseCorpus(): Promise<{
  verses: ParsedVerse[]
  script: GitaScript
}> {
  const rawRes = await fetch('/data/verse.json')
  if (!rawRes.ok) throw new Error(`verse.json HTTP ${rawRes.status}`)
  const raw = (await rawRes.json()) as VerseRaw[]
  const parsed = withEffectiveSpeakers(sortByOrder(parseAllVerses(raw)))

  let telugu: TeluguVerseRow[] | null = null
  try {
    const teRes = await fetch(TELUGU_URL)
    if (teRes.ok) {
      telugu = (await teRes.json()) as TeluguVerseRow[]
    }
  } catch {
    telugu = null
  }

  if (telugu?.length) {
    const merged = mergeTeluguOverlay(parsed, telugu)
    return {
      verses: withEffectiveSpeakers(merged.verses),
      script: merged.script,
    }
  }

  return { verses: parsed, script: 'telugu' }
}

/** Kick off corpus load at app boot (safe to call multiple times). */
export function prefetchVerseCorpusNow(): void {
  prefetchVerseCorpus(fetchVerseCorpus)
}

export async function loadVerseCorpus(): Promise<{
  verses: ParsedVerse[]
  script: GitaScript
}> {
  return loadVerseCorpusCached(fetchVerseCorpus)
}