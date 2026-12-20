const STORAGE_KEY = 'gitabhyas_device_id'

function randomId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return `dev-${Math.random().toString(36).slice(2)}-${Date.now()}`
}

export function getDeviceId(): string {
  try {
    const existing = localStorage.getItem(STORAGE_KEY)
    if (existing && existing.length >= 8) return existing
    const next = randomId()
    localStorage.setItem(STORAGE_KEY, next)
    return next
  } catch {
    return randomId()
  }
}