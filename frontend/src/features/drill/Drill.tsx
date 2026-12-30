import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BookPanel } from '../../components/BookPanel'
import { ConfusionGroupPanel } from '../../components/ConfusionGroupPanel'
import { hasFeature } from '../../lib/entitlements'
import { useMe } from '../../hooks/useMe'
import { getVerseCorpusSync, loadVerseCorpus } from '../../lib/loadVerses'
import {
  applyPracticeFilters,
  clampChaptersForEntitlements,
  clampPracticeFilters,
  effectivePadaSlots,
  filtersSummaryPills,
  isUvachaNumberingMode,
  type UpgradeReason,
} from '../../lib/practiceFilters'
import {
  initialPracticeFilters,
  loadStoredSession,
  practiceDeckSettingsKey,
  sanitizeSessionForDeck,
  saveStoredFilters,
  saveStoredSession,
  type StoredPracticeSession,
} from '../../lib/practicePersist'
import {
  buildDeck,
  createQueue,
  drawNextWithRefill,
  findVerse,
  requeueAtEnd,
  type PracticeCard,
  type PracticeQueue,
} from '../../lib/practiceDeck'
import { fetchConfusionShow, type ConfusionShowResponse } from '../../api/confusion'
import {
  anchorOrderForConfusionGroup,
  buildLocalShowView,
  buildShowViewFromApi,
  type ShowView,
} from '../../lib/showView'
import {
  buildAskForPada,
  buildAskForUvachaPada,
  buildPracticeRound,
} from '../../lib/verseOrder'
import type { AskRound, GitaScript, ParsedVerse, PracticeFilters } from '../../lib/types'
import { useAuth } from '../auth/AuthContext'
import { isAuthEnabled } from '../../api/config'
import { startTrial } from '../../api/trial'
import { HARD_SLOKAS_UPCOMING } from '../../lib/featureFlags'
import { LoadingScreen } from '../../components/LoadingScreen'
import { ProfileUserIcon } from '../../components/ProfileUserIcon'
import { navigate } from '../../lib/navigate'
import { FilterBar } from './FilterBar'
import { FilterSheet } from './FilterSheet'
import { UpgradeSheet } from './UpgradeSheet'
import './Drill.css'

export function Drill() {
  const { accessToken } = useAuth()
  const authApi = isAuthEnabled()
  const {
    me,
    entitlements: effectiveEntitlements,
    loading: meLoading,
    error: meError,
    refetch: refetchMe,
  } = useMe()

  const corpusBoot = getVerseCorpusSync()
  const [all, setAll] = useState<ParsedVerse[]>(() => corpusBoot?.verses ?? [])
  const [gitaScript, setGitaScript] = useState<GitaScript>(() => corpusBoot?.script ?? 'telugu')
  const [loadError, setLoadError] = useState<string | null>(null)
  const [filters, setFilters] = useState<PracticeFilters>(() => initialPracticeFilters())
  const pendingSessionRef = useRef<StoredPracticeSession | null>(loadStoredSession())
  const [filterSheetOpen, setFilterSheetOpen] = useState(false)
  const [upgradeReason, setUpgradeReason] = useState<UpgradeReason | null>(null)
  const [practiceQueue, setPracticeQueue] = useState<PracticeQueue | null>(null)
  const [currentCard, setCurrentCard] = useState<PracticeCard | null>(null)
  const [round, setRound] = useState<AskRound | null>(null)
  const [shown, setShown] = useState<ShowView | null>(null)
  const canNumber = hasFeature(effectiveEntitlements, 'NUMBERING')
  const canUvacha = hasFeature(effectiveEntitlements, 'UVACHA')
  const canConfusion = !HARD_SLOKAS_UPCOMING && hasFeature(effectiveEntitlements, 'CONFUSION')
  /** Entitled confusion Show (API + panels); filter pill only adds ★ marks in the 5-śloka bar. */
  const confusionShowEnabled = canConfusion && authApi && Boolean(accessToken)
  const confusionWindowMarks = filters.confusionOnly && canConfusion
  const confusionShowCacheRef = useRef<{
    maxChapter: number
    byOrder: Map<number, ConfusionShowResponse>
    inflight: Map<number, Promise<ConfusionShowResponse | null>>
  }>({ maxChapter: -1, byOrder: new Map(), inflight: new Map() })

  const prefetchConfusionShow = useCallback(
    (anchorVerseOrder: number) => {
      if (!confusionShowEnabled || !accessToken) return
      const cache = confusionShowCacheRef.current
      const maxChapter = effectiveEntitlements.maxChapter
      if (cache.maxChapter !== maxChapter) {
        cache.maxChapter = maxChapter
        cache.byOrder.clear()
        cache.inflight.clear()
      }
      if (cache.byOrder.has(anchorVerseOrder) || cache.inflight.has(anchorVerseOrder)) {
        return
      }
      const p = fetchConfusionShow(accessToken, anchorVerseOrder)
        .then((payload) => {
          cache.byOrder.set(anchorVerseOrder, payload)
          cache.inflight.delete(anchorVerseOrder)
          return payload
        })
        .catch(() => {
          cache.inflight.delete(anchorVerseOrder)
          return null
        })
      cache.inflight.set(anchorVerseOrder, p)
    },
    [accessToken, confusionShowEnabled, effectiveEntitlements.maxChapter],
  )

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

  const filtersForDeck = useMemo(
    () => clampPracticeFilters(filters, effectiveEntitlements),
    [filters, effectiveEntitlements],
  )

  const pool = useMemo(
    () => applyPracticeFilters(all, filtersForDeck, effectiveEntitlements),
    [all, filtersForDeck, effectiveEntitlements],
  )

  const padas = useMemo(() => effectivePadaSlots(filtersForDeck.padas), [filtersForDeck.padas])
  const allCards = useMemo(() => buildDeck(pool, padas), [pool, padas])

  const practiceEntitlementsReady = !authApi || !meLoading

  const deckSettingsKey = useMemo(
    () => practiceDeckSettingsKey(filtersForDeck, pool.length),
    [filtersForDeck, pool.length],
  )

  const uvachaNumbering = isUvachaNumberingMode(filters, effectiveEntitlements)
  const uvachaAsk =
    canUvacha && !filters.askByNumber && filters.uvachas.length > 0

  const buildRound = useCallback(
    (verse: ParsedVerse, pada: 'pada1' | 'pada2') => {
      const mode =
        filters.askByNumber && canNumber
          ? 'number'
          : uvachaAsk
            ? 'uvacha'
            : 'default'
      return buildPracticeRound(verse, pada, mode)
    },
    [filters.askByNumber, canNumber, uvachaAsk],
  )

  useEffect(() => {
    if (!practiceEntitlementsReady) return
    if (allCards.length === 0) {
      setPracticeQueue(null)
      setCurrentCard(null)
      setRound(null)
      setShown(null)
      saveStoredSession(null)
      return
    }
    const key = deckSettingsKey
    const pending = pendingSessionRef.current
    if (pending?.deckKey === key) {
      pendingSessionRef.current = null
      const session = sanitizeSessionForDeck(pending, allCards)
      setPracticeQueue({ queue: session.queue, total: session.total })
      if (session.currentCard) {
        const verse = findVerse(all, session.currentCard.verseOrder)
        if (verse) {
          setCurrentCard(session.currentCard)
          setRound(buildRound(verse, session.currentCard.pada))
        } else {
          setCurrentCard(null)
          setRound(null)
        }
      } else {
        setCurrentCard(null)
        setRound(null)
      }
      setShown(null)
      return
    }
    pendingSessionRef.current = null
    setPracticeQueue(createQueue(allCards))
    setCurrentCard(null)
    setRound(null)
    setShown(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deck resets only when deckSettingsKey changes
  }, [deckSettingsKey, practiceEntitlementsReady])

  useEffect(() => {
    saveStoredFilters(filters)
  }, [filters])

  useEffect(() => {
    if (!practiceEntitlementsReady || !practiceQueue || allCards.length === 0) return
    saveStoredSession({
      deckKey: deckSettingsKey,
      queue: practiceQueue.queue,
      total: practiceQueue.total,
      currentCard,
    })
  }, [
    practiceQueue,
    currentCard,
    deckSettingsKey,
    practiceEntitlementsReady,
    allCards.length,
  ])

  const applyCard = useCallback(
    (card: PracticeCard) => {
      const verse = findVerse(all, card.verseOrder)
      if (!verse) return
      setCurrentCard(card)
      setRound(buildRound(verse, card.pada))
      setShown(null)
      prefetchConfusionShow(verse.verseOrder)
    },
    [all, buildRound, prefetchConfusionShow],
  )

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
    const anchor = round.verse
    const maxChapter = effectiveEntitlements.maxChapter
    const local = buildLocalShowView(all, anchor, maxChapter)
    setShown(local)

    if (!confusionShowEnabled || !accessToken) return

    const cache = confusionShowCacheRef.current
    const cached = cache.byOrder.get(anchor.verseOrder)
    if (cached) {
      setShown(buildShowViewFromApi(all, cached))
      return
    }

    const inflight = cache.inflight.get(anchor.verseOrder)
    const request =
      inflight ??
      fetchConfusionShow(accessToken, anchor.verseOrder)
        .then((payload) => {
          cache.byOrder.set(anchor.verseOrder, payload)
          cache.inflight.delete(anchor.verseOrder)
          return payload
        })
        .catch(() => null)

    if (!inflight) {
      cache.inflight.set(anchor.verseOrder, request)
    }

    void request.then((payload) => {
      if (!payload) return
      setShown(buildShowViewFromApi(all, payload))
    })
  }, [all, round, effectiveEntitlements.maxChapter, accessToken, confusionShowEnabled])

  const onNextWord = useCallback(() => {
    if (!round || filters.askByNumber) return
    if (round.wordCount >= round.maxWords) return
    const nextCount = round.wordCount + 1
    if (round.askStyle === 'uvacha') {
      setRound(buildAskForUvachaPada(round.verse, round.pada, nextCount))
    } else {
      setRound(buildAskForPada(round.verse, round.pada, nextCount))
    }
    setShown(null)
  }, [round, filters.askByNumber])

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

  const applyFilters = useCallback(
    (next: PracticeFilters) => {
      const chapters = clampChaptersForEntitlements(next.chapters, effectiveEntitlements)
      let uvachas = next.uvachas
      if (uvachas.length > 0 && !hasFeature(effectiveEntitlements, 'UVACHA')) {
        uvachas = []
      }
      let askByNumber = next.askByNumber
      if (askByNumber && !canNumber) askByNumber = false
      let confusionOnly = next.confusionOnly
      if (confusionOnly && !canConfusion) confusionOnly = false
      setFilters({ ...next, chapters, uvachas, askByNumber, confusionOnly })
    },
    [effectiveEntitlements, canNumber, canConfusion],
  )

  const openUpgrade = useCallback((reason: UpgradeReason) => {
    setUpgradeReason(reason)
  }, [])

  const handleStartTrial = useCallback(async () => {
    if (!accessToken) return
    await startTrial(accessToken)
    await refetchMe()
  }, [accessToken, refetchMe])

  const trialEndsLabel = useMemo(() => {
    const raw = effectiveEntitlements.trial.endsAt
    if (!raw) return null
    try {
      return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(raw))
    } catch {
      return raw
    }
  }, [effectiveEntitlements.trial.endsAt])

  useEffect(() => {
    if (!authApi || !effectiveEntitlements.trial.active) return
    const id = window.setInterval(
      () => void refetchMe({ background: true }),
      5 * 60_000,
    )
    return () => window.clearInterval(id)
  }, [authApi, effectiveEntitlements.trial.active, refetchMe])

  const summaryPills = useMemo(
    () => filtersSummaryPills(filtersForDeck, effectiveEntitlements),
    [filtersForDeck, effectiveEntitlements],
  )
  const showPassageNumbers = true
  const inRound = Boolean(currentCard && round)
  const canNextWord = Boolean(
    round && !filters.askByNumber && round.wordCount < round.maxWords,
  )

  if (loadError) {
    return (
      <div className="drill-shell" data-script={gitaScript}>
        <p className="drill-error">Could not load verses. Check your connection and try again.</p>
      </div>
    )
  }

  if (all.length === 0) {
    return <LoadingScreen message="Loading verses…" data-script={gitaScript} />
  }

  return (
    <div className="drill-shell" data-script={gitaScript}>
      <header className="app-bar app-bar--split">
        <span className="app-bar-title">Gitabhyas</span>
        {authApi ? (
          <div className="app-bar-actions">
            <a
              href="/profile"
              className="app-bar-link app-bar-link--icon"
              aria-label="Profile"
              onClick={(ev) => {
                ev.preventDefault()
                navigate('/profile')
              }}
            >
              <ProfileUserIcon size={16} />
            </a>
          </div>
        ) : null}
      </header>

      <FilterBar
        pills={summaryPills}
        onOpenFilters={() => setFilterSheetOpen(true)}
      />

      {authApi && meError ? (
        <p className="drill-error" style={{ margin: '0 1rem 0.5rem' }}>
          {meError}{' '}
          <button type="button" className="auth-alt-link" onClick={() => void refetchMe()}>
            Retry
          </button>
        </p>
      ) : null}

      {effectiveEntitlements.trial.active && trialEndsLabel ? (
        <p className="filter-included-banner" style={{ margin: 0 }}>
          Trial active — speakers, numbering, and hard ślokas on chapters 1–5 until {trialEndsLabel}.
        </p>
      ) : null}

      <div className="drill-scroll app-scroll-y">
        <section className="hint-card" aria-live="polite" aria-label="Ask hint">
          {round ? (
            <>
              <p className="hint-kicker">
                {filters.askByNumber && canNumber
                  ? uvachaNumbering
                    ? 'Recite this uvacha (by number)'
                    : 'Recite this śloka'
                  : round.askStyle === 'uvacha' && round.uvachaLine
                    ? 'Recite uvacha and pada'
                    : 'Recite from memory'}
              </p>
              {round.askStyle === 'uvacha' && round.uvachaLine ? (
                <div className="hint-ask-stack">
                  <p className="hint-uvacha-line" dir="auto">
                    {round.uvachaLine}
                  </p>
                  <p className="hint-text hint-text--pada" dir="auto">
                    {round.askText
                      .trim()
                      .split(/\s+/)
                      .filter(Boolean)
                      .map((word, idx) => (
                        <span
                          key={`${round.verse.verseOrder}-${round.pada}-${round.wordCount}-${idx}`}
                          className="hint-word"
                        >
                          {word}
                        </span>
                      ))}
                  </p>
                </div>
              ) : round.askStyle === 'uvacha' ? (
                <p className="hint-text" dir="auto">
                  {round.askText
                    .trim()
                    .split(/\s+/)
                    .filter(Boolean)
                    .map((word, idx) => (
                      <span
                        key={`${round.verse.verseOrder}-${round.pada}-${round.wordCount}-${idx}`}
                        className="hint-word"
                      >
                        {word}
                      </span>
                    ))}
                </p>
              ) : (
                <p className="hint-text" dir="auto">
                  {round.askText
                    .trim()
                    .split(/\s+/)
                    .filter(Boolean)
                    .map((word, idx) => (
                      <span
                        key={`${round.verse.verseOrder}-${round.pada}-${round.wordCount}-${idx}`}
                        className="hint-word"
                      >
                        {word}
                      </span>
                    ))}
                </p>
              )}
            </>
          ) : (
            <>
              <p className="hint-kicker">Ask</p>
              <p className="hint-empty">
                Tap <strong>Ask</strong> for a short hint. Recite, then <strong>Show</strong>.
              </p>
            </>
          )}
        </section>

        {shown ? (
          <section className="answer-block" aria-label="Shown passage">
            {(() => {
              const useConfusionLayout =
                canConfusion &&
                shown.confusionGroups.length > 0 &&
                round != null
              const practiceOrder = round?.verse.verseOrder
              const practiceInWindow =
                practiceOrder != null &&
                shown.window.some((v) => v.verseOrder === practiceOrder)
              return (
                <>
                  <BookPanel
                    verses={shown.window}
                    showVerseNumbers={showPassageNumbers}
                    anchorVerseOrder={
                      practiceInWindow ? practiceOrder : undefined
                    }
                    confusionHighlightOrders={
                      confusionWindowMarks ? shown.confusionInWindowOrders : []
                    }
                  />
                  {useConfusionLayout ? (
                    <div className="confusion-show-below">
                      <header className="confusion-show-intro">
                        <h3 className="confusion-show-heading">Confusion ślokas</h3>
                      </header>
                      <div className="confusion-panels-stack">
                        {shown.confusionGroups.map((group) => (
                          <ConfusionGroupPanel
                            key={group.groupId}
                            verses={group.verses}
                            script={gitaScript}
                            hint={group.hint}
                            hintTe={group.hintTe}
                            focusOrder={anchorOrderForConfusionGroup(
                              group,
                              round.verse.verseOrder,
                            )}
                          />
                        ))}
                      </div>
                    </div>
                  ) : null}
                </>
              )
            })()}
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

      <FilterSheet
        open={filterSheetOpen}
        applied={filters}
        entitlements={effectiveEntitlements}
        onClose={() => setFilterSheetOpen(false)}
        onApply={applyFilters}
        onRequestUpgrade={openUpgrade}
      />

      {upgradeReason ? (
        <UpgradeSheet
          reason={upgradeReason}
          entitlements={effectiveEntitlements}
          onClose={() => setUpgradeReason(null)}
          trialEligible={me?.trial.eligible ?? false}
          onStartTrial={authApi && accessToken ? handleStartTrial : undefined}
        />
      ) : null}
    </div>
  )
}