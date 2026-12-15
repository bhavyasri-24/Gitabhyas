import type { ParsedVerse, UvachaSpeaker } from './types'

export function speakerFromUvachaDev(text: string): UvachaSpeaker {
  const t = text.trim()
  if (/धृतराष्ट्र/u.test(t)) return 'dhritarashtra'
  if (/सञ्जय|संजय/u.test(t)) return 'sanjaya'
  if (/अर्जुन/u.test(t)) return 'arjuna'
  if (/भगवान/u.test(t)) return 'bhagavan'
  return 'other'
}

export const UVACHA_SPEAKER_OPTIONS: { id: UvachaSpeaker; label: string }[] = [
  { id: 'dhritarashtra', label: 'Dhritarashtra' },
  { id: 'sanjaya', label: 'Sanjaya' },
  { id: 'arjuna', label: 'Arjuna' },
  { id: 'bhagavan', label: 'Bhagavan' },
]

export function withEffectiveSpeakers(verses: ParsedVerse[]): ParsedVerse[] {
  let current: UvachaSpeaker | null = null
  return verses.map((v) => {
    if (v.speakerAtHeading != null) {
      current = v.speakerAtHeading
    }
    return { ...v, effectiveSpeaker: current }
  })
}