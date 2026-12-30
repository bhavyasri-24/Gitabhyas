import { useEffect, useState, type FormEvent } from 'react'
import { cancelSubscription, reactivateSubscriptionRenewal } from '../../api/billing'
import { patchMeProfile } from '../../api/me'
import { ApiError } from '../../api/http'
import { AppToast } from '../../components/AppToast'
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
import { isPaidPlanId } from '../../lib/planTier'
import { formatProfileDate, planExpiresOn, planTagTone } from './profilePlanStatus'
import '../auth/Auth.css'
import '../drill/Drill.css'

const LOCALE_OPTIONS = [{ code: 'te', label: 'Telugu' }] as const

export function ProfilePage() {
  const { accessToken, signOut } = useAuth()
  const authApi = isAuthEnabled()
  const { me, loading, error: loadError, applyMe, refetch } = useMe()

  const [name, setName] = useState('')
  const [dob, setDob] = useState('')
  const [city, setCity] = useState('')
  const [language, setLanguage] = useState('te')
  const [saveError, setSaveError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState(false)
  const [subscriptionBusy, setSubscriptionBusy] = useState(false)
  const [toast, setToast] = useState<{
    message: string
    variant: 'info' | 'success' | 'error'
  } | null>(null)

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
  const onPaidPlan = me != null && isPaidPlanId(me.plan.id)
  const renewalCancelled = Boolean(me?.subscription.cancel_at_period_end)

  const onCancelRenewal = async () => {
    if (!accessToken || !onPaidPlan || renewalCancelled) return
    const ok = window.confirm(
      'Cancel renewal? You keep your paid features until the end of this billing period. You can subscribe again later or turn renewal back on before then.',
    )
    if (!ok) return
    setSubscriptionBusy(true)
    setToast(null)
    try {
      await cancelSubscription(accessToken)
      await refetch()
      setToast({
        variant: 'success',
        message: 'Renewal cancelled. You keep access until the date shown below.',
      })
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Could not cancel'
      setToast({ variant: 'error', message: msg })
    } finally {
      setSubscriptionBusy(false)
    }
  }

  const onKeepPlan = async () => {
    if (!accessToken || !renewalCancelled) return
    setSubscriptionBusy(true)
    setToast(null)
    try {
      await reactivateSubscriptionRenewal(accessToken)
      await refetch()
      setToast({
        variant: 'success',
        message: 'Your plan will renew again at the end of this billing period.',
      })
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Could not update plan'
      setToast({ variant: 'error', message: msg })
    } finally {
      setSubscriptionBusy(false)
    }
  }

  const onSubmit = async (ev: FormEvent) => {
    ev.preventDefault()
    if (!editing) return
    if (!accessToken) {
      setSaveError('Sign in to update your profile.')
      return
    }
    setSaveError(null)
    setToast(null)
    setBusy(true)
    try {
      const updated = await patchMeProfile(accessToken, {
        name: name.trim() || null,
        dob: dob.trim() || null,
        city: city.trim() || null,
        language: language.trim() || null,
      })
      applyMe(updated)
      setEditing(false)
      setToast({ variant: 'info', message: 'Profile saved.' })
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : err instanceof Error ? err.message : 'Could not save profile'
      setSaveError(msg)
    } finally {
      setBusy(false)
    }
  }

  const showBusyOverlay = busy || subscriptionBusy

  return (
    <div className="drill-shell drill-shell--loadable">
      {toast ? (
        <AppToast
          message={toast.message}
          variant={toast.variant}
          placement="top"
          onDismiss={() => setToast(null)}
        />
      ) : null}
      {showBusyOverlay ? (
        <div className="loading-overlay" role="status" aria-live="polite" aria-busy="true">
          <LoadingScreen
            embedded
            message={busy ? 'Saving profile…' : 'Updating subscription…'}
          />
        </div>
      ) : null}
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
                onChange={(ev) => setName(ev.target.value)}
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
                onChange={(ev) => setDob(ev.target.value)}
              />
            </label>
            <label className="auth-label">
              State / region
              <select
                className="auth-input auth-select"
                value={city}
                disabled={!editing}
                onChange={(ev) => setCity(ev.target.value)}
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
                onChange={(ev) => setLanguage(ev.target.value)}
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
              {renewalCancelled && onPaidPlan ? (
                <p className="profile-plan-notice">
                  Renewal cancelled — access until {formatProfileDate(me.subscription.access_ends_at) ?? expiresLabel ?? '—'}.
                  You can subscribe again after that, or keep this plan:
                </p>
              ) : (
                <p className="profile-plan-expires">
                  {onPaidPlan
                    ? `Access until ${expiresLabel ?? '—'}`
                    : me.trial.active
                      ? `Trial until ${expiresLabel ?? '—'}`
                      : 'Free plan'}
                </p>
              )}
              <button
                type="button"
                className="profile-update-plan"
                onClick={() => navigate('/plans')}
              >
                {onPaidPlan ? 'Change or upgrade plan' : 'View plans'}
              </button>
              {onPaidPlan && renewalCancelled ? (
                <button
                  type="button"
                  className="btn primary"
                  disabled={subscriptionBusy}
                  onClick={() => void onKeepPlan()}
                >
                  {subscriptionBusy ? 'Saving…' : 'Keep my plan'}
                </button>
              ) : null}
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
              {onPaidPlan && !renewalCancelled ? (
                <button
                  type="button"
                  className="btn ghost profile-cancel-renewal"
                  disabled={subscriptionBusy}
                  onClick={() => void onCancelRenewal()}
                >
                  {subscriptionBusy ? 'Working…' : 'Cancel renewal'}
                </button>
              ) : null}
            </div>
          </form>
        ) : null}
      </div>
    </div>
  )
}