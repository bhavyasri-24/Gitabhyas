export type PadaChoice = 'pada1' | 'pada2' | 'both'

export type UvachaSpeaker =
  | 'dhritarashtra'
  | 'sanjaya'
  | 'arjuna'
  | 'bhagavan'
  | 'other'

export type PracticeFilters = {
  chapters: number[]
  /** Empty = all speakers. */
  uvachas: UvachaSpeaker[]
  padas: ('pada1' | 'pada2')[]
  askByNumber: boolean
  confusionOnly: boolean
}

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
  speakerAtHeading?: UvachaSpeaker | null
  effectiveSpeaker?: UvachaSpeaker | null
}

export type AskRound = {
  verse: ParsedVerse
  pada: 'pada1' | 'pada2'
  askText: string
  wordCount: number
  maxWords: number
}