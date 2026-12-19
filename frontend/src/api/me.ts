import { apiFetch } from './http'

export type MePlan = {
  id: string
  name: string
}

export type MeTrial = {
  active: boolean
  ends_at: string | null
  eligible: boolean
}

export type MeProfile = {
  name: string | null
  dob: string | null
  city: string | null
  language: string
}

export type MeResponse = {
  user_id: string
  phone: string
  display_locale: string
  plan: MePlan
  max_chapter: number
  features: string[]
  trial: MeTrial
  confusion_teaser_percent: number
  profile: MeProfile
}

export async function fetchMe(accessToken: string) {
  return apiFetch<MeResponse>('/api/me', {
    method: 'GET',
    accessToken,
  })
}