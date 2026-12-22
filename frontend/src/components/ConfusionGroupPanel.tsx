import { BookPanel } from './BookPanel'
import type { ParsedVerse } from '../lib/types'

type Props = {
  verses: ParsedVerse[]
  anchorOrder: number
}

export function ConfusionGroupPanel({ verses, anchorOrder }: Props) {
  if (verses.length === 0) return null

  return (
    <section className="confusion-panel" aria-label="Similar-sounding ślokas in this group">
      <p className="confusion-panel-title">Similar-sounding ślokas</p>
      <p className="confusion-panel-hint">
        Compare these together — they are often confused in recitation.
      </p>
      <BookPanel
        verses={verses}
        showVerseNumbers
        bookClassName="book--confusion-group"
        anchorVerseOrder={anchorOrder}
      />
    </section>
  )
}