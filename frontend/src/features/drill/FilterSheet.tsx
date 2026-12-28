import { useCallback, useEffect, useState } from 'react'
import type { Entitlements } from '../../lib/entitlements'
import { hasFeature } from '../../lib/entitlements'
import {
  chaptersLockedHint,
  filterIncludedBanner,
  filterLockState,
  hasLockedFilters,
  lockedPlanBadge,
  upgradeDividerLabel,
} from '../../lib/filterPlanUi'
import {
  ALL_CHAPTER_NUMBERS,
  allChaptersSelected,
  allowedChapterNumbers,
  defaultPracticeFilters,
  FILTER_DESCRIPTIONS,
  FILTER_MODE_LABELS,
  type UpgradeReason,
} from '../../lib/practiceFilters'
import { HARD_SLOKAS_UPCOMING } from '../../lib/featureFlags'
import { UVACHA_SPEAKER_OPTIONS } from '../../lib/uvachaSpeaker'
import type { PracticeFilters, UvachaSpeaker } from '../../lib/types'
import { FilterChip } from './FilterChip'
import { FilterIcon } from './FilterIcon'
import { OnOffPills } from './OnOffPills'

type Props = {
  open: boolean
  applied: PracticeFilters
  entitlements: Entitlements
  onClose: () => void
  onApply: (next: PracticeFilters) => void
  onRequestUpgrade: (reason: UpgradeReason) => void
}

export function FilterSheet({
  open,
  applied,
  entitlements,
  onClose,
  onApply,
  onRequestUpgrade,
}: Props) {
  const [draft, setDraft] = useState<PracticeFilters>(applied)

  useEffect(() => {
    if (open) setDraft(applied)
  }, [open, applied])

  const locks = filterLockState(entitlements)
  const showUpgradeSection = hasLockedFilters(entitlements)
  const chaptersHint = chaptersLockedHint(entitlements)

  const canUvacha = hasFeature(entitlements, 'UVACHA')
  const canNumber = hasFeature(entitlements, 'NUMBERING')
  const canConfusion = !HARD_SLOKAS_UPCOMING && hasFeature(entitlements, 'CONFUSION')
  const maxCh = entitlements.maxChapter

  const uvachaBadge = lockedPlanBadge('uvacha', entitlements)
  const numberBadge = lockedPlanBadge('numbering', entitlements)
  const confusionBadge = HARD_SLOKAS_UPCOMING
    ? 'Soon'
    : lockedPlanBadge('confusion', entitlements)

  const chaptersAllActive = allChaptersSelected(draft.chapters, maxCh)

  const selectAllChapters = () => {
    setDraft((d) => ({ ...d, chapters: [...allowedChapterNumbers(maxCh)] }))
  }

  const toggleChapter = (ch: number) => {
    if (ch > maxCh) {
      onRequestUpgrade('chapter')
      return
    }
    setDraft((prev) => {
      if (allChaptersSelected(prev.chapters, maxCh)) {
        return { ...prev, chapters: [ch] }
      }
      if (prev.chapters.includes(ch)) {
        const next = prev.chapters.filter((c) => c !== ch)
        return { ...prev, chapters: next.length ? next : [...prev.chapters] }
      }
      return { ...prev, chapters: [...prev.chapters, ch].sort((a, b) => a - b) }
    })
  }

  const selectAllUvachas = () => {
    if (!canUvacha) {
      onRequestUpgrade('uvacha')
      return
    }
    setDraft((d) => ({ ...d, uvachas: [] }))
  }

  const uvachaAllActive = draft.uvachas.length === 0

  const toggleUvacha = (id: UvachaSpeaker) => {
    if (!canUvacha) {
      onRequestUpgrade('uvacha')
      return
    }
    setDraft((prev) => {
      if (prev.uvachas.length === 0) {
        return { ...prev, uvachas: [id] }
      }
      if (prev.uvachas.includes(id)) {
        const next = prev.uvachas.filter((x) => x !== id)
        return { ...prev, uvachas: next }
      }
      return { ...prev, uvachas: [...prev.uvachas, id] }
    })
  }

  const uvachaActive = (id: UvachaSpeaker) => draft.uvachas.includes(id)

  const togglePada = (slot: 'pada1' | 'pada2') => {
    setDraft((prev) => {
      const has = prev.padas.includes(slot)
      if (has) {
        const next = prev.padas.filter((p) => p !== slot)
        return { ...prev, padas: next.length ? next : prev.padas }
      }
      return { ...prev, padas: [...prev.padas, slot] }
    })
  }

  const setAskByNumber = useCallback(
    (value: boolean) => {
      if (value && !canNumber) {
        onRequestUpgrade('numbering')
        return
      }
      setDraft((d) => ({ ...d, askByNumber: value }))
    },
    [canNumber, onRequestUpgrade],
  )

  const setConfusionShow = useCallback(
    (value: boolean) => {
      if (HARD_SLOKAS_UPCOMING) return
      if (value && !canConfusion) {
        onRequestUpgrade('confusion')
        return
      }
      setDraft((d) => ({ ...d, confusionOnly: value }))
    },
    [canConfusion, onRequestUpgrade],
  )

  const reset = () => setDraft(defaultPracticeFilters())
  const apply = () => {
    onApply(draft)
    onClose()
  }

  const upgradeSectionClass = showUpgradeSection
    ? 'filter-section filter-section--upgrade'
    : 'filter-section filter-section--primary'

  if (!open) return null

  return (
    <div className="sheet-root" role="presentation">
      <button type="button" className="sheet-backdrop" aria-label="Close" onClick={onClose} />
      <div role="dialog" aria-labelledby="filter-sheet-title" className="sheet-panel filter-sheet">
        <header className="sheet-header">
          <div className="sheet-title-row">
            <FilterIcon size={26} />
            <h2 id="filter-sheet-title" className="sheet-title">
              Filters
            </h2>
          </div>
          <button type="button" className="sheet-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </header>

        <div className="sheet-scroll app-scroll-y">
          <p className="filter-included-banner">{filterIncludedBanner(entitlements)}</p>

          <section className="filter-section filter-section--primary">
            <h3 className="control-label control-label--lg">Chapters</h3>
            <p className="filter-hint">{FILTER_DESCRIPTIONS.chapters}</p>
            {chaptersHint ? (
              <p className="filter-hint filter-hint--sub">{chaptersHint}</p>
            ) : null}
            <div className="chapters chapters-grid chapters-grid--comfort">
              <FilterChip active={chaptersAllActive} onClick={selectAllChapters} wide>
                All
              </FilterChip>
              {ALL_CHAPTER_NUMBERS.map((ch) => {
                const locked = ch > maxCh
                const active = !locked && draft.chapters.includes(ch)
                return (
                  <FilterChip
                    key={ch}
                    locked={locked}
                    active={active}
                    aria-pressed={active}
                    onClick={() => toggleChapter(ch)}
                  >
                    {ch}
                  </FilterChip>
                )
              })}
            </div>
          </section>

          <section className="filter-section filter-section--primary">
            <h3 className="control-label control-label--lg">Pada</h3>
            <p className="filter-hint">{FILTER_DESCRIPTIONS.pada}</p>
            <div className="pada-row pada-row--comfort">
              <FilterChip
                active={draft.padas.includes('pada1')}
                onClick={() => togglePada('pada1')}
              >
                Pada 1
              </FilterChip>
              <FilterChip
                active={draft.padas.includes('pada2')}
                onClick={() => togglePada('pada2')}
              >
                Pada 2
              </FilterChip>
            </div>
          </section>

          {showUpgradeSection ? (
            <div className="filter-upgrade-divider" role="separator">
              <span>{upgradeDividerLabel(entitlements)}</span>
            </div>
          ) : null}

          <section className={upgradeSectionClass}>
            <h3 className="control-label">
              Uvachas
              {uvachaBadge ? <span className="label-lock">{uvachaBadge}</span> : null}
            </h3>
            <p className="filter-hint">{FILTER_DESCRIPTIONS.uvachas}</p>
            <div className="uvacha-speaker-grid">
              <FilterChip
                wide
                locked={locks.uvacha}
                active={canUvacha && uvachaAllActive}
                onClick={selectAllUvachas}
              >
                All
              </FilterChip>
              {UVACHA_SPEAKER_OPTIONS.map((opt) => (
                <FilterChip
                  key={opt.id}
                  wide
                  locked={locks.uvacha}
                  active={canUvacha && uvachaActive(opt.id)}
                  onClick={() => toggleUvacha(opt.id)}
                >
                  {opt.label}
                </FilterChip>
              ))}
            </div>
          </section>

          <section className={`${upgradeSectionClass} filter-onoff-list`}>
            <h3 className="control-label">Practice modes</h3>
            <OnOffPills
              label={FILTER_MODE_LABELS.confusionShow}
              description={FILTER_DESCRIPTIONS.confusionOnly}
              badge={confusionBadge}
              value={draft.confusionOnly}
              locked={HARD_SLOKAS_UPCOMING || locks.confusion}
              onChange={(on) => setConfusionShow(on)}
              onLocked={() => {
                if (!HARD_SLOKAS_UPCOMING) onRequestUpgrade('confusion')
              }}
            />
            <OnOffPills
              label={FILTER_MODE_LABELS.askByNumber}
              description={FILTER_DESCRIPTIONS.askByNumber}
              badge={numberBadge}
              value={draft.askByNumber}
              locked={locks.numbering}
              onChange={(on) => setAskByNumber(on)}
              onLocked={() => onRequestUpgrade('numbering')}
            />
          </section>
        </div>

        <footer className="sheet-footer">
          <button type="button" className="btn ghost" onClick={reset}>
            Reset
          </button>
          <button type="button" className="btn primary" onClick={apply}>
            Apply
          </button>
        </footer>
      </div>
    </div>
  )
}