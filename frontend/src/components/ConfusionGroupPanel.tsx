import { BookPanel } from './BookPanel'
import { confusionHintForDisplay } from '../lib/confusionHintDisplay'
import type { GitaScript, ParsedVerse } from '../lib/types'
import { verseRef } from '../lib/verseRef'

type Props = {
  verses: ParsedVerse[]
  /** Bold first — usually the group member in the 5-śloka Show bar. */
  focusOrder: number
  script: GitaScript
  /** Curator note (Devanagari from API). */
  hint?: string | null
  hintTe?: string | null
}

function orderedForDisplay(
  verses: ParsedVerse[],
  focusOrder: number,
): ParsedVerse[] {
  const focus = verses.find((v) => v.verseOrder === focusOrder)
  if (!focus) {
    return [...verses].sort((a, b) => a.verseOrder - b.verseOrder)
  }
  const rest = verses
    .filter((v) => v.verseOrder !== focusOrder)
    .sort((a, b) => a.verseOrder - b.verseOrder)
  return [focus, ...rest]
}

export function ConfusionGroupPanel({ verses, focusOrder, script, hint, hintTe }: Props) {
  if (verses.length < 2) return null

  const ordered = orderedForDisplay(verses, focusOrder)
  const focus = ordered[0]!
  const { lines: hintLines, label: hintLabel, teluguTypography } = confusionHintForDisplay(
    ordered,
    script,
    hint,
    hintTe,
  )

  return (
    <section
      className="confusion-panel"
      aria-label={`Confusion group ${verseRef(focus.chapter, focus.verse)}`}
    >
      {hintLines.length > 0 ? (
        <div
          className={`confusion-panel-hint${
            teluguTypography ? ' confusion-panel-hint--telugu' : ''
          }`}
        >
          <p className="confusion-panel-hint-label">{hintLabel}</p>
          <ul className="confusion-panel-hint-lines">
            {hintLines.map((line, index) => (
              <li key={`${index}-${line}`}>{line}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <BookPanel
        verses={ordered}
        showVerseNumbers
        bookClassName="book--confusion-group"
        anchorVerseOrder={focus.verseOrder}
        confusionHighlightOrders={ordered.map((v) => v.verseOrder)}
      />
    </section>
  )
}