export type PadaChoice = 'pada1' | 'pada2' | 'both'

export type GitaScript = 'devanagari' | 'telugu'

export type VerseRaw = {
  chapter_number: number
  verse_number: number
  verse_order: number
  text: string
  title?: string
}

/** Curated Telugu from BG-Telugu (or similar). Keyed by `verse_order`. */
export type TeluguVerseRow = {
  verse_order: number
  uvacha?: string | null
  pada1: string
  pada2: string
}

export type ParsedVerse = {
  chapter: number
  verse: number
  verseOrder: number
  uvacha: string | null
  pada1: string
  pada2: string
}

export type AskRound = {
  verse: ParsedVerse
  pada: 'pada1' | 'pada2'
  askText: string
  wordCount: number
  maxWords: number
}