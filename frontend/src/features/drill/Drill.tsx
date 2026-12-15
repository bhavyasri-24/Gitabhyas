import { useCallback, useEffect, useMemo, useState } from 'react'
import { BookPanel } from '../../components/BookPanel'
import { loadVerseCorpus } from '../../lib/loadVerses'
import {
  buildDeck,
  createQueue,
  drawNextWithRefill,
  findVerse,
  requeueAtEnd,
  type PracticeCard,
  type PracticeQueue,
} from '../../lib/practiceDeck'
import {
  FREE_MAX_CHAPTER,
  SHOW_WINDOW,
  buildAskForPada,
  filterByChapters,
  showWindow,
} from '../../lib/verseOrder'
import type { AskRound, GitaScript, PadaChoice, ParsedVerse } from '../../lib/types'
import './Drill.css'

const FREE_CHAPTERS = [1, 2, 3, 4, 5] as const

function chaptersKey(chapters: number[]): string {
  return [...chapters].sort((a, b) => a - b).join(',')
}

export function Drill() {
  const [all, setAll] = useState<ParsedVerse[]>([])
  const [gitaScript, setGitaScript] = useState<GitaScript>('devanagari')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [padaChoice, setPadaChoice] = useState<PadaChoice>('pada1')
  const [chapters, setChapters] = useState<number[]>([...FREE_CHAPTERS])
  const [practiceQueue, setPracticeQueue] = useState<PracticeQueue | null>(null)
  const [currentCard, setCurrentCard] = useState<PracticeCard | null>(null)
  const [round, setRound] = useState<AskRound | null>(null)
  const [shown, setShown] = useState<ParsedVerse[] | null>(null)

  useEffect(() => {
    let cancelled = false
    loadVerseCorpus()
      .then(({ verses, script }) => {
        if (cancelled) return
        setAll(verses)
        setGitaScript(script)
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

  const allCards = useMemo(() => buildDeck(pool, padaChoice), [pool, padaChoice])

  const deckSettingsKey = useMemo(
    () => `${chaptersKey(chapters)}|${padaChoice}|${pool.length}`,
    [chapters, padaChoice, pool.length],
  )

  useEffect(() => {
    if (allCards.length === 0) {
      setPracticeQueue(null)
      setCurrentCard(null)
      setRound(null)
      setShown(null)
      return
    }
    setPracticeQueue(createQueue(allCards))
    setCurrentCard(null)
    setRound(null)
    setShown(null)
  }, [deckSettingsKey, allCards])

  const applyCard = useCallback((card: PracticeCard) => {
    const verse = findVerse(all, card.verseOrder)
    if (!verse) return
    setCurrentCard(card)
    setRound(buildAskForPada(verse, card.pada, 2))
    setShown(null)
  }, [all])

  const pullNextCard = useCallback(() => {
    if (!practiceQueue || allCards.length === 0) return
    const { queue: nextQueue, card } = drawNextWithRefill(practiceQueue, allCards)
    setPracticeQueue(nextQueue)
    if (card) applyCard(card)
    else {
      setCurrentCard(null)
      setRound(null)
      setShown(null)
    }
  }, [practiceQueue, allCards, applyCard])

  const onAsk = useCallback(() => {
    pullNextCard()
  }, [pullNextCard])

  const onShow = useCallback(() => {
    if (!round) return
    setShown(showWindow(all, round.verse.verseOrder, FREE_MAX_CHAPTER, SHOW_WINDOW))
  }, [all, round])

  const onNextWord = useCallback(() => {
    if (!round) return
    if (round.wordCount >= round.maxWords) return
    const nextCount = round.wordCount + 1
    setRound(buildAskForPada(round.verse, round.pada, nextCount))
    setShown(null)
  }, [round])

  /** Missed / forgot / practice again — same card goes to end, then next random hint. */
  const onPracticeAgainLater = useCallback(() => {
    if (!currentCard || !practiceQueue) return
    const withRequeue = requeueAtEnd(practiceQueue, currentCard)
    const { queue: nextQueue, card } = drawNextWithRefill(withRequeue, allCards)
    setPracticeQueue(nextQueue)
    if (card) applyCard(card)
    else {
      setCurrentCard(null)
      setRound(null)
      setShown(null)
    }
  }, [currentCard, practiceQueue, allCards, applyCard])

  const isAllChapters =
    chapters.length === FREE_CHAPTERS.length &&
    FREE_CHAPTERS.every((ch) => chapters.includes(ch))

  const selectAllChapters = () => {
    setChapters([...FREE_CHAPTERS])
  }

  const toggleChapter = (ch: number) => {
    setChapters((prev) => {
      const allOn =
        prev.length === FREE_CHAPTERS.length && FREE_CHAPTERS.every((c) => prev.includes(c))
      if (allOn) {
        return [ch]
      }
      if (prev.includes(ch)) {
        const next = prev.filter((c) => c !== ch)
        return next.length ? next : prev
      }
      return [...prev, ch].sort((a, b) => a - b)
    })
  }

  const inRound = Boolean(currentCard && round)
  const canNextWord = Boolean(round && round.wordCount < round.maxWords)

  if (loadError) {
    return (
      <div className="drill-shell" data-script={gitaScript}>
        <p className="drill-error">Could not load verses. Check your connection and try again.</p>
      </div>
    )
  }

  if (all.length === 0) {
    return (
      <div className="drill-shell" data-script={gitaScript}>
        <p className="drill-muted">Loading…</p>
      </div>
    )
  }

  return (
    <div className="drill-shell" data-script={gitaScript}>
      <header className="app-bar">
        <span className="app-bar-title">Gitabhyas</span>
      </header>

      <div className="drill-scroll">
        <section className="drill-controls" aria-label="Practice settings">
          <p className="control-label">Pada</p>
          <div className="seg" role="group" aria-label="Pada">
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

          <p className="control-label">Chapters</p>
          <div className="chapters">
            <button
              type="button"
              className={isAllChapters ? 'chip chip-all active' : 'chip chip-all'}
              onClick={selectAllChapters}
              aria-pressed={isAllChapters}
            >
              All
            </button>
            {FREE_CHAPTERS.map((ch) => (
              <button
                key={ch}
                type="button"
                className={
                  !isAllChapters && chapters.includes(ch) ? 'chip active' : 'chip'
                }
                onClick={() => toggleChapter(ch)}
                aria-pressed={chapters.includes(ch)}
              >
                {ch}
              </button>
            ))}
          </div>
        </section>

        <section className="hint-card" aria-live="polite">
          {round ? (
            <>
              <p className="hint-kicker">Recite from memory</p>
              <p className="hint-text">{round.askText}</p>
            </>
          ) : (
            <p className="hint-empty">Tap <strong>Ask</strong> for a short hint. Recite, then <strong>Show</strong>.</p>
          )}
        </section>

        {shown ? (
          <section className="answer-block">
            <BookPanel verses={shown} />
          </section>
        ) : null}
      </div>

      <footer className="drill-footer">
        {inRound ? (
          <div className="footer-stack">
            <button type="button" className="btn ghost" onClick={onPracticeAgainLater}>
              Missed — ask again later
            </button>
            <button
              type="button"
              className="btn ghost"
              onClick={onNextWord}
              disabled={!canNextWord}
            >
              Next word
            </button>
          </div>
        ) : null}

        <div className="footer-main">
          <button type="button" className="btn secondary" onClick={onShow} disabled={!round}>
            Show
          </button>
          <button
            type="button"
            className="btn primary"
            onClick={onAsk}
            disabled={allCards.length === 0}
          >
            {inRound ? 'Next' : 'Ask'}
          </button>
        </div>
      </footer>
    </div>
  )
}