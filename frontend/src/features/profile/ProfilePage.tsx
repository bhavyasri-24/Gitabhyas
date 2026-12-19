import { useEffect, useState, type FormEvent } from 'react'
import { patchMeProfile } from '../../api/me'
import { ApiError } from '../../api/http'
import { isAuthEnabled } from '../../api/config'
import { useAuth } from '../auth/AuthContext'
import { INDIAN_STATES_AND_UTS } from '../auth/indianStates'
import { useMe } from '../../hooks/useMe'
import '../auth/Auth.css'
import '../drill/Drill.css'

const LOCALE_OPTIONS = [{ code: 'te', label: 'Telugu' }] as const

export function ProfilePage() {
  const { accessToken } = useAuth()
  const authApi = isAuthEnabled()
  const { me, loading, error: loadError, refetch } = useMe(accessToken, authApi)

  const [name, setName] = useState('')
  const [dob, setDob] = useState('')
  const [city, setCity] = useState('')
  const [language, setLanguage] = useState('te')
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!me) return
    setName(me.profile.name ?? '')
    setDob(me.profile.dob ?? '')
    setCity(me.profile.city ?? '')
    setLanguage(me.profile.language || me.display_locale || 'te')
  }, [me])

  const onSubmit = async (ev: FormEvent) => {
    ev.preventDefault()
    if (!accessToken) {
      setSaveError('Sign in to update your profile.')
      return
    }
    setSaveError(null)
    setSaved(false)
    setBusy(true)
    try {
      await patchMeProfile(accessToken, {
        name: name.trim() || null,
        dob: dob.trim() || null,
        city: city.trim() || null,
        language: language.trim() || null,
      })
      await refetch()
      setSaved(true)
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Could not save profile'
      setSaveError(msg)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="drill-shell">
      <header className="app-bar">
        <span className="app-bar-title">Profile</span>
      </header>
      <div className="drill-scroll">
        {!authApi ? (
          <p className="drill-muted">Sign-in is disabled in this build.</p>
        ) : !accessToken ? (
          <p className="drill-muted">Sign in to view and edit your profile.</p>
        ) : loading ? (
          <p className="drill-muted">Loading…</p>
        ) : loadError ? (
          <>
            <p className="drill-error">{loadError}</p>
            <button type="button" className="btn primary" onClick={() => void refetch()}>
              Retry
            </button>
          </>
        ) : me ? (
          <form className="auth-form profile-form" onSubmit={(ev) => void onSubmit(ev)}>
            <p className="auth-subtitle" style={{ margin: 0 }}>
              Phone <strong className="auth-phone">{me.phone}</strong>
            </p>
            <p className="auth-subtitle" style={{ margin: 0 }}>
              Plan: {me.plan.name}
            </p>
            <label className="auth-label">
              Name
              <input
                className="auth-input"
                value={name}
                onChange={(ev) => {
                  setName(ev.target.value)
                  setSaved(false)
                }}
                placeholder="Your name"
                autoComplete="name"
              />
            </label>
            <label className="auth-label">
              Date of birth
              <input
                className="auth-input"
                type="date"
                value={dob}
                onChange={(ev) => {
                  setDob(ev.target.value)
                  setSaved(false)
                }}
              />
            </label>
            <label className="auth-label">
              State / region
              <select
                className="auth-input auth-select"
                value={city}
                onChange={(ev) => {
                  setCity(ev.target.value)
                  setSaved(false)
                }}
              >
                <option value="">Not set</option>
                {INDIAN_STATES_AND_UTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="auth-label">
              Practice language
              <select
                className="auth-input auth-select"
                value={language}
                onChange={(ev) => {
                  setLanguage(ev.target.value)
                  setSaved(false)
                }}
              >
                {LOCALE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
            {saveError ? (
              <p className="auth-error" role="alert">
                {saveError}
              </p>
            ) : null}
            {saved ? (
              <p className="drill-muted" role="status">
                Profile saved.
              </p>
            ) : null}
            <button type="submit" className="auth-btn auth-btn--primary" disabled={busy}>
              {busy ? 'Saving…' : 'Save profile'}
            </button>
          </form>
        ) : null}
        <a href="/" className="btn ghost" style={{ marginTop: '1rem' }}>
          Back to practice
        </a>
      </div>
    </div>
  )
}