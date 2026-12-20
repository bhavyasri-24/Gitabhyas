import '../features/auth/Auth.css'
import '../features/drill/Drill.css'
import './LoadingScreen.css'

type Props = {
  message?: string
  /** Inside parent layout (profile scroll, overlay). */
  embedded?: boolean
  'data-script'?: string
}

export function LoadingScreen({
  message = 'Loading…',
  embedded = false,
  'data-script': dataScript,
}: Props) {
  const body = (
    <div
      className={
        embedded ? 'loading-screen loading-screen--embedded' : 'loading-screen'
      }
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      {!embedded ? <p className="auth-brand loading-screen-brand">Gitabhyas</p> : null}
      <div className="loading-screen-icon" aria-hidden>
        <div className="loading-screen-spinner" />
      </div>
      <p className="loading-screen-message">{message}</p>
    </div>
  )

  if (embedded) {
    return body
  }

  return (
    <div className="drill-shell loading-screen-shell" data-script={dataScript}>
      {body}
    </div>
  )
}