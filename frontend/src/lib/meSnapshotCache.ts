import type { MeResponse } from '../api/me'

const KEY = 'gitabhyas.me.snapshot.v1'

export function loadMeSnapshot(): MeResponse | null {
  if (typeof sessionStorage === 'undefined') return null
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    return JSON.parse(raw) as MeResponse
  } catch {
    return null
  }
}

export function saveMeSnapshot(me: MeResponse): void {
  if (typeof sessionStorage === 'undefined') return
  try {
    sessionStorage.setItem(KEY, JSON.stringify(me))
  } catch {
    /* quota / private mode */
  }
}

export function clearMeSnapshot(): void {
  if (typeof sessionStorage === 'undefined') return
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}