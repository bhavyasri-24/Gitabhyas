import { getApiBaseUrl } from './config'

export type ConfusionGroupBlock = {
  group_id: string
  verse_orders: number[]
  in_window_orders: number[]
  focus_verse_order?: number | null
  hint?: string | null
  hint_te?: string | null
}

export type ConfusionShowResponse = {
  window_verse_orders: number[]
  confusion_group_verse_orders: number[]
  show_confusion_panel: boolean
  confusion_in_window_orders: number[]
  confusion_groups?: ConfusionGroupBlock[]
}

async function authFetch(path: string, accessToken: string, init?: RequestInit): Promise<Response> {
  const base = getApiBaseUrl()
  if (!base) throw new Error('API URL not configured')
  return fetch(`${base}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers ?? {}),
    },
  })
}

export async function fetchConfusionShow(
  accessToken: string,
  anchorVerseOrder: number,
): Promise<ConfusionShowResponse> {
  const res = await authFetch('/api/confusion/show', accessToken, {
    method: 'POST',
    body: JSON.stringify({ anchor_verse_order: anchorVerseOrder }),
  })
  if (!res.ok) {
    throw new Error(`confusion/show HTTP ${res.status}`)
  }
  return (await res.json()) as ConfusionShowResponse
}