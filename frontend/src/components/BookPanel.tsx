import type { ParsedVerse } from '../lib/types'

type Props = {
  verses: ParsedVerse[]
  showVerseNumbers?: boolean
}

export function BookPanel({ verses, showVerseNumbers = false }: Props) {
  if (verses.length === 0) return null

  let lastUvacha: string | null = null

  return (
    <article className="book" aria-label="Answer">
      {verses.map((v) => {
        const showUvacha = Boolean(v.uvacha && v.uvacha !== lastUvacha)
        if (v.uvacha) lastUvacha = v.uvacha
        const refLabel = `${v.chapter}.${v.verse}`
        return (
          <div key={v.verseOrder} className="book-verse">
            {showUvacha ? <p className="book-uvacha">{v.uvacha}</p> : null}
            <div className={showVerseNumbers ? 'book-verse-row' : undefined}>
              {showVerseNumbers ? (
                <span
                  className="verse-num verse-num--show"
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