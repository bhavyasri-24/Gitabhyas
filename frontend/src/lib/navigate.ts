/** Client-side path change without full reload (keeps session + cached API data). */
export function navigate(path: string) {
  const next = new URL(path, window.location.origin)
  const nextHref = `${next.pathname}${next.search}${next.hash}`
  const cur = `${window.location.pathname}${window.location.search}${window.location.hash}`
  if (cur === nextHref) return
  window.history.pushState({}, '', nextHref)
  window.dispatchEvent(new PopStateEvent('popstate'))
}