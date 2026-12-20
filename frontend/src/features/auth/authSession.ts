/** Remove legacy tokens / profile blobs from sessionStorage (security migration). */
export function clearLegacyBrowserAuthStorage() {
  try {
    sessionStorage.removeItem('gitabhyas_access_token')
    sessionStorage.removeItem('gitabhyas_refresh_token')
    sessionStorage.removeItem('gitabhyas_me_v1')
  } catch {
    /* ignore */
  }
}