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
                {(v.displayLines?.length ? v.displayLines : [v.pada1, v.pada2]).map((line, idx, lines) => {
                  const isQuad = lines.length === 4
                  const danda =
                    isQuad && idx === 1 ? '।' : isQuad && idx === 3 ? '॥' : !isQuad && idx === 0 ? '।' : !isQuad && idx === 1 ? '॥' : null
                  return (
                    <p key={idx} className="book-pada">
                      {line}
                      {danda ? <span className="danda">{danda}</span> : null}
                    </p>
                  )
                })}
              </div>
            </div>
          </div>
        )
      })}
    </article>
  )
}