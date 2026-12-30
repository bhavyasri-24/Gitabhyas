const STORAGE_KEY = 'gitabhyas.afterAuthPlans'

export function setPlansAfterAuth() {
  try {
    sessionStorage.setItem(STORAGE_KEY, '1')
  } catch {
    /* ignore quota / private mode */
  }
}

function hasPlansAfterAuth(): boolean {
  try {
    return sessionStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function clearPlansAfterAuth() {
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    /* ignore */
  }
}

export function loginPathForPlans() {
  return '/login?next=plans'
}

export function pathAfterAuth(): string {
  if (new URLSearchParams(window.location.search).get('next') === 'plans') {
    return '/plans'
  }
  return hasPlansAfterAuth() ? '/plans' : '/practice'
}
