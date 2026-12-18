const ACCESS_KEY = 'gitabhyas_access_token'
const REFRESH_KEY = 'gitabhyas_refresh_token'

export function loadStoredTokens(): { access: string | null; refresh: string | null } {
  try {
    return {
      access: sessionStorage.getItem(ACCESS_KEY),
      refresh: sessionStorage.getItem(REFRESH_KEY),
    }
  } catch {
    return { access: null, refresh: null }
  }
}

export function saveTokens(access: string, refresh: string) {
  try {
    sessionStorage.setItem(ACCESS_KEY, access)
    sessionStorage.setItem(REFRESH_KEY, refresh)
  } catch {
    /* ignore */
  }
}

export function clearTokens() {
  try {
    sessionStorage.removeItem(ACCESS_KEY)
    sessionStorage.removeItem(REFRESH_KEY)
  } catch {
    /* ignore */
  }
}