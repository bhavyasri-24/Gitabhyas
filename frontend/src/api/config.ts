export function getApiBaseUrl(): string {
  const url = import.meta.env.VITE_API_URL?.trim() ?? ''
  return url.replace(/\/$/, '')
}

export function isAuthEnabled(): boolean {
  if (import.meta.env.VITE_SKIP_AUTH === 'true') return false
  return Boolean(getApiBaseUrl())
}