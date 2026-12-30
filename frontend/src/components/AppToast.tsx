import { useEffect } from 'react'
import './AppToast.css'

type Props = {
  message: string
  variant?: 'info' | 'success' | 'error'
  onDismiss: () => void
  /** Auto-hide after ms; 0 = manual only */
  durationMs?: number
  placement?: 'top' | 'bottom'
}

const VARIANT_ICON: Record<'info' | 'success' | 'error', string> = {
  info: '◆',
  success: '✓',
  error: '!',
}

export function AppToast({
  message,
  variant = 'info',
  onDismiss,
  durationMs = 5000,
  placement = 'bottom',
}: Props) {
  useEffect(() => {
    if (durationMs <= 0) return
    const id = window.setTimeout(onDismiss, durationMs)
    return () => window.clearTimeout(id)
  }, [durationMs, onDismiss, message])

  return (
    <div className="app-toast-layer">
      <button
        type="button"
        className="app-toast-scrim"
        aria-label="Dismiss notification"
        onClick={onDismiss}
      />
      <div
        className={`app-toast-host app-toast-host--${placement}`}
        role="status"
        aria-live="polite"
      >
        <div className={`app-toast app-toast--${variant}`}>
          <span className="app-toast-icon" aria-hidden>
            {VARIANT_ICON[variant]}
          </span>
          <p className="app-toast-text">{message}</p>
          <button type="button" className="app-toast-dismiss" onClick={onDismiss} aria-label="Dismiss">
            ×
          </button>
        </div>
      </div>
    </div>
  )
}