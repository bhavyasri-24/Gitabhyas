/** Errors when VITE_APP_ENV=production. Empty list means the build may proceed. */

const BLOCKED_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "::1"])

function isBlockedApiUrl(raw) {
  const value = (raw ?? "").trim()
  if (!value) return "VITE_API_URL is required (production API origin, no trailing path)."
  let url
  try {
    url = new URL(value)
  } catch {
    return "VITE_API_URL must be an absolute https URL."
  }
  if (url.protocol !== "https:") return "VITE_API_URL must use https (not localhost or ngrok)."
  const host = url.hostname.toLowerCase()
  if (BLOCKED_HOSTS.has(host) || host.includes("ngrok")) {
    return "VITE_API_URL must be the Render API host, not localhost or ngrok."
  }
  if (url.username || url.password || url.search || url.hash) {
    return "VITE_API_URL must be only the API origin (no user, query, or hash)."
  }
  return null
}

export function productionFrontendEnvErrors(env) {
  const errors = []
  const apiError = isBlockedApiUrl(env.VITE_API_URL)
  if (apiError) errors.push(apiError)

  if ((env.VITE_SKIP_AUTH ?? "").trim().toLowerCase() === "true") {
    errors.push("VITE_SKIP_AUTH must not be true in production.")
  }
  const liveOtp =
    (env.VITE_LIVE_OTP ?? env.VITE_MSG91_OTP_ENABLED ?? "").trim().toLowerCase() === "true"
  if (!liveOtp) {
    errors.push("VITE_LIVE_OTP must be true in production (real MSG91 OTP).")
  }
  if (!(env.VITE_MSG91_WIDGET_ID ?? "").trim()) {
    errors.push("VITE_MSG91_WIDGET_ID is required in production.")
  }
  if (!(env.VITE_MSG91_TOKEN_AUTH ?? "").trim()) {
    errors.push("VITE_MSG91_TOKEN_AUTH is required in production.")
  }
  return errors
}
