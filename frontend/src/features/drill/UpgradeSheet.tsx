import { upgradeCopy, type UpgradeReason } from '../../lib/practiceFilters'

type Props = {
  reason: UpgradeReason
  onClose: () => void
}

export function UpgradeSheet({ reason, onClose }: Props) {
  const copy = upgradeCopy(reason)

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
        <div className="sheet-actions">
          <button type="button" className="btn primary" onClick={onClose}>
            {copy.cta}
          </button>
          <button type="button" className="btn ghost sheet-ghost" onClick={onClose}>
            Continue with free practice
          </button>
        </div>
      </div>
    </div>
  )
}