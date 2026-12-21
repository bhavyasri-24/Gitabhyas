/** Bridges apiFetch session refresh to React auth state (avoids circular imports with dynamic import). */

type AuthRefreshBridge = {
  setAccessToken: (token: string | null) => void
  onSessionExpired: () => void
}

let bridge: AuthRefreshBridge = {
  setAccessToken: () => {},
  onSessionExpired: () => {},
}

let refreshInFlight: Promise<string | null> | null = null

export function registerAuthRefreshBridge(next: AuthRefreshBridge) {
  bridge = next
}

/** One shared refresh for concurrent 401s; returns new access token or null if logged out. */
export async function refreshAccessTokenIfPossible(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight

  refreshInFlight = (async () => {
    try {
      const { refreshSession } = await import('./auth')
      const tokens = await refreshSession()
      bridge.setAccessToken(tokens.access_token)
      return tokens.access_token
    } catch {
      bridge.setAccessToken(null)
      bridge.onSessionExpired()
      return null
    } finally {
      refreshInFlight = null
    }
  })()

  return refreshInFlight
}