/** Stub until `GET /api/me` (V5). */
export type GitaFeature =
  | 'ALL_CHAPTERS'
  | 'UVACHA'
  | 'NUMBERING'
  | 'CONFUSION'

export type Entitlements = {
  maxChapter: number
  features: ReadonlySet<GitaFeature>
  trial: { active: boolean; endsAt: string | null }
}

export const FREE_ENTITLEMENTS: Entitlements = {
  maxChapter: 5,
  features: new Set(),
  trial: { active: false, endsAt: null },
}

export function hasFeature(ent: Entitlements, feature: GitaFeature): boolean {
  return ent.features.has(feature)
}