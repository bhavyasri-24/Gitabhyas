import type { ParsedVerse } from '../lib/types'
import { verseRef } from '../lib/verseRef'

type Props = {
  verses: ParsedVerse[]
  showVerseNumbers?: boolean
  /** Highlight verses that belong to the active confusion group (in the 5-śloka window). */
  confusionHighlightOrders?: number[]
  /** Extra class on the book shell (e.g. green similar-sounding block). */
  bookClassName?: string
  /** Bold ref for the śloka being practiced (similar-sounding list). */
  anchorVerseOrder?: number
}

export function BookPanel({
  verses,
  showVerseNumbers = false,
  confusionHighlightOrders = [],
  bookClassName,
  anchorVerseOrder,
}: Props) {
  if (verses.length === 0) return null

  const highlight = new Set(confusionHighlightOrders)
  let lastUvacha: string | null = null

  const bookClasses = ['book', bookClassName].filter(Boolean).join(' ')

  return (
    <article className={bookClasses} aria-label="Answer">
      {verses.map((v) => {
        const showUvacha = Boolean(v.uvacha && v.uvacha !== lastUvacha)
        if (v.uvacha) lastUvacha = v.uvacha
        const isConfusion = highlight.has(v.verseOrder)
        const isAnchor = anchorVerseOrder != null && v.verseOrder === anchorVerseOrder
        const refLabel = verseRef(v.chapter, v.verse)
        return (
          <div key={v.verseOrder} className="book-verse">
            {showUvacha ? <p className="book-uvacha">{v.uvacha}</p> : null}
            <div className={showVerseNumbers ? 'book-verse-row' : undefined}>
              {isConfusion ? (
                <span className="book-verse-star" aria-hidden="true">
                  ★
                </span>
              ) : null}
              {showVerseNumbers ? (
                <span
                  className={
                    'verse-num verse-num--show' + (isAnchor ? ' verse-num--anchor' : '')
                  }
                  dir="ltr"
                  aria-label={`Chapter ${v.chapter}, verse ${v.verse}`}
                >
                  {refLabel}
                </span>
              ) : null}
              <div className="book-verse-text">
                <p className="book-pada">
                  {v.pada1}
                  <span className="danda">।</span>
                </p>
                <p className="book-pada">
                  {v.pada2}
                  <span className="danda">॥</span>
                </p>
              </div>
            </div>
          </div>
        )
      })}
    </article>
  )
}