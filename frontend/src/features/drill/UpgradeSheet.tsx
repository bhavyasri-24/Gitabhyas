import { useState } from 'react'
import { navigate } from '../../lib/navigate'
import type { Entitlements } from '../../lib/entitlements'
import { upgradeCopy, type UpgradeReason } from '../../lib/practiceFilters'
import { HARD_SLOKAS_UPCOMING } from '../../lib/featureFlags'

type Props = {
  reason: UpgradeReason
  entitlements: Entitlements
  onClose: () => void
  trialEligible?: boolean
  onStartTrial?: () => Promise<void>
}

export function UpgradeSheet({
  reason,
  entitlements,
  onClose,
  trialEligible = false,
  onStartTrial,
}: Props) {
  const copy = upgradeCopy(reason, entitlements)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const showTrialCta =
    (reason === 'uvacha' || reason === 'numbering' || reason === 'confusion') &&
    trialEligible &&
    Boolean(onStartTrial)

  const isConfusionUpcoming = reason === 'confusion' && HARD_SLOKAS_UPCOMING

  const onTrialClick = () => {
    if (!onStartTrial) return
    setError(null)
    setStarting(true)
    void onStartTrial()
      .then(() => onClose())
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : 'Could not start trial'
        setError(msg)
      })
      .finally(() => setStarting(false))
  }

  return (
    <div className="sheet-root" role="presentation">
      <button type="button" className="sheet-backdrop" aria-label="Close" onClick={onClose} />
      <div
        role="dialog"
        aria-labelledby="upgrade-title"
        className="sheet-panel upgrade-panel"
      >
        <h2 id="upgrade-title" className="sheet-title">
          {copy.title}
        </h2>
        <p className="upgrade-body">{copy.body}</p>
        {error ? <p className="drill-error">{error}</p> : null}
        <div className="sheet-actions">
          {isConfusionUpcoming ? (
            <button type="button" className="btn primary" onClick={onClose}>
              Got it
            </button>
          ) : showTrialCta ? (
            <button
              type="button"
              className="btn primary"
              disabled={starting}
              onClick={onTrialClick}
            >
              {starting ? 'Starting…' : copy.cta}
            </button>
          ) : (
            <a
              href="/plans"
              className="btn primary"
              onClick={(ev) => {
                ev.preventDefault()
                navigate('/plans')
              }}
            >
              {copy.cta}
            </a>
          )}
          <button type="button" className="btn ghost sheet-ghost" onClick={onClose}>
            Continue with free practice
          </button>
        </div>
      </div>
    </div>
  )
}