import { apiFetch } from './http'
import type { MeResponse } from './me'

export async function startTrial(accessToken: string) {
  return apiFetch<MeResponse>('/api/trial/start', {
    method: 'POST',
    accessToken,
    body: '{}',
  })
}