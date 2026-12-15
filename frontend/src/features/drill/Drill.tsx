import { useCallback, useEffect, useMemo, useState } from 'react'
import { BookPanel } from '../../components/BookPanel'
import { parseAllVerses } from '../../lib/parseVerse'
import {
  FREE_MAX_CHAPTER,
  SHOW_WINDOW,
  buildAsk,
  filterByChapters,
  pickRandom,
  showWindow,
  sortByOrder,
} from '../../lib/verseOrder'
import type { AskRound, PadaChoice, ParsedVerse, VerseRaw } from '../../lib/types'
import './Drill.css'

const FREE_CHAPTERS = [1, 2, 3, 4, 5] as const

export function Drill() {
  const [all, setAll] = useState<ParsedVerse[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [padaChoice, setPadaChoice] = useState<PadaChoice>('pada1')
  const [chapters, setChapters] = useState<number[]>([...FREE_CHAPTERS])
  const [round, setRound] = useState<AskRound | null>(null)
  const [shown, setShown] = useState<ParsedVerse[] | null>(null)

  useEffect(() => {
    let cancelled = false
    fetch('/data/verse.json')
      .then((res) => {
        if (!res.ok) throw new Error(`verse.json HTTP ${res.status}`)
        return res.json() as Promise<VerseRaw[]>
      })
      .then((raw) => {
        if (cancelled) return
        const parsed = sortByOrder(parseAllVerses(raw))
        setAll(parsed)
        setLoadError(null)
      })
      .catch((err: Error) => {
        if (!cancelled) setLoadError(err.message)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const pool = useMemo(
    () => filterByChapters(all, chapters.length ? chapters : [...FREE_CHAPTERS]),
    [all, chapters],
  )

  const nextAsk = useCallback(() => {
    const verse = pickRandom(pool)
    if (!verse) return
    setRound(buildAsk(verse, padaChoice))
    setShown(null)
  }, [pool, padaChoice])

  const onShow = useCallback(() => {
    if (!round) return
    setShown(showWindow(all, round.verse.verseOrder, FREE_MAX_CHAPTER, SHOW_WINDOW))
  }, [all, round])

  const toggleChapter = (ch: number) => {
    setChapters((prev) => {
      if (prev.includes(ch)) {
        const next = prev.filter((c) => c !== ch)
        return next.length ? next : prev
      }
      return [...prev, ch].sort((a, b) => a - b)
    })
  }

  if (loadError) {
    return (
      <p className="drill-error">
        Could not load verses: {loadError}
      </p>
    )
  }

  if (all.length === 0) {
    return <p className="drill-muted">Loading verses…</p>
  }

  return (
    <div className="drill">
      <header className="drill-header">
        <p className="brand">Gitabhyas</p>
        <h1>Practice</h1>
        <p className="drill-sub">
          Free · chapters 1–{FREE_MAX_CHAPTER} · Ask 2 words · Show up to {SHOW_WINDOW}
        </p>
      </header>

      <section className="drill-controls" aria-label="Practice settings">
        <fieldset className="control-block">
          <legend>Pada</legend>
          <div className="seg">
            {(
              [
                ['pada1', 'Pada 1'],
                ['pada2', 'Pada 2'],
                ['both', 'Both'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={padaChoice === value ? 'seg-btn active' : 'seg-btn'}
                onClick={() => setPadaChoice(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="control-block">
          <legend>Chapters</legend>
          <div className="chapters">
            {FREE_CHAPTERS.map((ch) => (
              <button
                key={ch}
                type="button"
                className={chapters.includes(ch) ? 'chip active' : 'chip'}
                onClick={() => toggleChapter(ch)}
                aria-pressed={chapters.includes(ch)}
              >
                {ch}
              </button>
            ))}
          </div>
        </fieldset>
      </section>

      <section className="ask-panel" aria-live="polite">
        {round ? (
          <>
            <p className="ask-label">
              Ask · {round.pada === 'pada1' ? 'Pada 1' : 'Pada 2'}
            </p>
            <p className="ask-text">{round.askText}</p>
          </>
        ) : (
          <p className="ask-placeholder">Tap Ask for a 2-word hint. Recite, then Show.</p>
        )}
      </section>

      <div className="actions">
        <button type="button" className="btn primary" onClick={nextAsk} disabled={pool.length === 0}>
          Ask
        </button>
        <button type="button" className="btn" onClick={onShow} disabled={!round}>
          Show
        </button>
      </div>

      {shown ? (
        <section className="show-section">
          <p className="show-meta">
            Showing {shown.length} śloka{shown.length === 1 ? '' : 's'}
            {shown.length < SHOW_WINDOW ? ` (capped at chapter ${FREE_MAX_CHAPTER})` : ''}
          </p>
          <BookPanel verses={shown} />
        </section>
      ) : null}
    </div>
  )
}
