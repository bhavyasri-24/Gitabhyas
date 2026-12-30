import { confusionHintLinesTelugu } from './confusionHintTelugu'
import type { GitaScript, ParsedVerse } from './types'

export const CONFUSION_HINT_LABEL: Record<GitaScript, string> = {
  telugu: 'పోలికైన పదబంధాలు',
  devanagari: 'Similar phrases',
}

/** Strip markdown emphasis markers from curator hints. */
export function formatConfusionHintIast(raw: string): string {
  return raw.replace(/\*([^*]+)\*/g, '$1')
}

/**
 * One line per similar phrase (same structure as bg-confusing-shlokas-list.md).
 * Splits on / and · between phrases; keeps parenthetical notes on the same segment.
 */
export function splitConfusionHintLines(hintIast: string): string[] {
  const cleaned = formatConfusionHintIast(hintIast.trim())
  return cleaned
    .split(/\s*(?:\/|·)\s*/)
    .map((s) => s.trim())
    .filter(Boolean)
}

/**
 * Confusion hint = curator similar-word lines from confusion-groups.json (via API),
 * not opening lines of full ślokas.
 */
export function confusionHintForDisplay(
  verses: ParsedVerse[],
  script: GitaScript,
  hint: string | null | undefined,
  hintTe?: string | null | undefined,
): { lines: string[]; label: string; teluguTypography: boolean } {
  const label = CONFUSION_HINT_LABEL[script]
  if (script === 'telugu' && hintTe?.trim()) {
    return {
      lines: splitConfusionHintLines(hintTe),
      label,
      teluguTypography: true,
    }
  }
  if (hint?.trim()) {
    const segments = splitConfusionHintLines(hint)
    const lines =
      script === 'telugu'
        ? confusionHintLinesTelugu(verses, segments)
        : segments
    return {
      lines,
      label,
      teluguTypography: script === 'telugu',
    }
  }
  return { lines: [], label, teluguTypography: false }
}