import { useEffect, useState, type FormEvent } from 'react'
import { patchMeProfile } from '../../api/me'
import { ApiError } from '../../api/http'
import { isAuthEnabled } from '../../api/config'
import { useAuth } from '../auth/AuthContext'
import { INDIAN_STATES_AND_UTS } from '../auth/indianStates'
import { useMe } from '../../hooks/useMe'
import { LoadingScreen } from '../../components/LoadingScreen'
import '../../components/LoadingScreen.css'
import { ScreenHeader } from '../../components/ScreenHeader'
import { navigate } from '../../lib/navigate'
import { PlanStatusTag } from './PlanStatusTag'
import { ProfileMetaRow } from './ProfileMetaRow'
import { planExpiresOn, planTagTone } from './profilePlanStatus'
import '../auth/Auth.css'
import '../drill/Drill.css'

const LOCALE_OPTIONS = [{ code: 'te', label: 'Telugu' }] as const

export function ProfilePage() {
  const { accessToken, signOut } = useAuth()
  const authApi = isAuthEnabled()
  const { me, loading, error: loadError, refetch } = useMe(accessToken, authApi)

  const [name, setName] = useState('')
  const [dob, setDob] = useState('')
  const [city, setCity] = useState('')
  const [language, setLanguage] = useState('te')
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(false)

  const fillFromMe = (profile: NonNullable<typeof me>['profile'], locale: string) => {
    setName(profile.name ?? '')
    setDob(profile.dob ?? '')
    setCity(profile.city ?? '')
    setLanguage(profile.language || locale || 'te')
  }

  useEffect(() => {
    if (!me || editing) return
    fillFromMe(me.profile, me.display_locale)
  }, [me, editing])

  const expiresLabel = me ? planExpiresOn(me) : null

  const onSubmit = async (ev: FormEvent) => {
    ev.preventDefault()
    if (!editing) return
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
      setEditing(false)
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
      <ScreenHeader brand />
      <div className="drill-scroll app-scroll-y">
        {!authApi ? (
          <p className="drill-muted">Sign-in is disabled in this build.</p>
        ) : !me && loading ? (
          <LoadingScreen embedded />
        ) : loadError && !me ? (
          <>
            <p className="drill-error">{loadError}</p>
            <button type="button" className="btn primary" onClick={() => void refetch()}>
              Retry
            </button>
          </>
        ) : me ? (
          <form
            className="auth-form profile-form profile-form--spaced profile-form--loadable"
            onSubmit={(ev) => void onSubmit(ev)}
          >
            {busy ? (
              <div className="loading-overlay" aria-hidden>
                <LoadingScreen embedded message="Saving profile…" />
              </div>
            ) : null}
            <div className="profile-meta-block profile-meta-block--top">
              <ProfileMetaRow
                label="Phone"
                value={me.phone}
                trailing={<PlanStatusTag tone={planTagTone(me.plan.id)} name={me.plan.name} />}
              />
            </div>
            <label className="auth-label">
              Name
              <input
                className="auth-input"
                value={name}
                readOnly={!editing}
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
                readOnly={!editing}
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
                disabled={!editing}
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
                disabled={!editing}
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
            {editing ? (
              <div className="profile-actions">
                <button type="submit" className="btn primary" disabled={busy}>
                  {busy ? 'Saving…' : 'Save profile'}
                </button>
                <button
                  type="button"
                  className="btn ghost"
                  disabled={busy}
                  onClick={() => {
                    if (me) fillFromMe(me.profile, me.display_locale)
                    setSaveError(null)
                    setEditing(false)
                  }}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button type="button" className="btn primary" onClick={() => setEditing(true)}>
                Edit
              </button>
            )}
            <div className="profile-plan-section">
              <p className="profile-plan-expires">
                Plan expires on {expiresLabel ?? '—'}
              </p>
              <button
                type="button"
                className="profile-update-plan"
                onClick={() => navigate('/plans')}
              >
                Update plan
              </button>
            </div>
            <div className="profile-footer">
              <button
                type="button"
                className="btn ghost profile-logout"
                onClick={() => {
                  void signOut().then(() => {
                    window.location.href = '/'
                  })
                }}
              >
                Log out
              </button>
            </div>
          </form>
        ) : null}
      </div>
    </div>
  )
}