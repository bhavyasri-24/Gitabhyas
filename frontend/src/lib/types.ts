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
  /** When on (with CONFUSION entitlement), Show marks similar-sounding groups — does not limit Ask deck. */
  confusionOnly: boolean
}

export type GitaScript = 'devanagari' | 'telugu'

export type VerseRaw = {
  chapter_number: number
  verse_number: number
  verse_order: number
  text: string
  title?: string
  transliteration?: string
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
  /** Uvacha heading for this speaker block (from nearest earlier śloka with uvacha). */
  sectionUvacha?: string | null
  /** Four-line metre (two lines per pada); Show uses these instead of collapsing to first/last. */
  displayLines?: string[]
  /** IAST from corpus; used to map confusion hints to Telugu pada words. */
  transliteration?: string
}

export type AskStyle = 'default' | 'uvacha' | 'number'

export type AskRound = {
  verse: ParsedVerse
  pada: 'pada1' | 'pada2'
  askText: string
  wordCount: number
  maxWords: number
  askStyle: AskStyle
  /** Uvacha line only (askStyle `uvacha`); pada words live in `askText`. */
  uvachaLine?: string | null
}