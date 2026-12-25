import { BookPanel } from './BookPanel'
import type { ParsedVerse } from '../lib/types'
import { verseRef } from '../lib/verseRef'

type Props = {
  verses: ParsedVerse[]
  /** Bold first — usually the group member in the 5-śloka Show bar. */
  focusOrder: number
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

export function ConfusionGroupPanel({ verses, focusOrder }: Props) {
  if (verses.length < 2) return null

  const ordered = orderedForDisplay(verses, focusOrder)
  const focus = ordered[0]!

  return (
    <section
      className="confusion-panel"
      aria-label={`Confusion group ${verseRef(focus.chapter, focus.verse)}`}
    >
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