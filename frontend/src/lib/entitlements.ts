import type { MeResponse } from '../api/me'

export type GitaFeature =
  | 'ALL_CHAPTERS'
  | 'UVACHA'
  | 'NUMBERING'
  | 'CONFUSION'

const KNOWN_FEATURES: ReadonlySet<GitaFeature> = new Set([
  'ALL_CHAPTERS',
  'UVACHA',
  'NUMBERING',
  'CONFUSION',
])

export type Entitlements = {
  planId: string
  planName: string
  maxChapter: number
  features: ReadonlySet<GitaFeature>
  trial: {
    active: boolean
    endsAt: string | null
    eligible: boolean
    used: boolean
    selfServiceEnabled: boolean
  }
}

/** Local / no-API mode (`VITE_API_URL` unset or `VITE_SKIP_AUTH`). */
export const FREE_ENTITLEMENTS: Entitlements = {
  planId: 'FREE',
  planName: 'Free',
  maxChapter: 5,
  features: new Set(),
  trial: {
    active: false,
    endsAt: null,
    eligible: false,
    used: false,
    selfServiceEnabled: false,
  },
}

export function entitlementsFromMe(me: MeResponse): Entitlements {
  const features = new Set<GitaFeature>()
  for (const id of me.features) {
    if (KNOWN_FEATURES.has(id as GitaFeature)) {
      features.add(id as GitaFeature)
    }
  }
  return {
    planId: me.plan.id,
    planName: me.plan.name,
    maxChapter: me.max_chapter,
    features,
    trial: {
      active: me.trial.active,
      endsAt: me.trial.ends_at,
      eligible: me.trial.eligible,
      used: me.trial.used,
      selfServiceEnabled: me.trial.self_service_enabled,
    },
  }
}

export function hasFeature(ent: Entitlements, feature: GitaFeature): boolean {
  return ent.features.has(feature)
}