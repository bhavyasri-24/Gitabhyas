import assert from "node:assert/strict"
import test from "node:test"
import { productionFrontendEnvErrors } from "./check-prod-env.mjs"

const ok = {
  VITE_API_URL: "https://gitabhyas-api.onrender.com",
  VITE_MSG91_OTP_ENABLED: "true",
  VITE_MSG91_WIDGET_ID: "widget",
  VITE_MSG91_TOKEN_AUTH: "token",
}

test("accepts the Render API origin", () => {
  assert.deepEqual(productionFrontendEnvErrors(ok), [])
})

test("rejects localhost, ngrok, and missing MSG91", () => {
  const errors = productionFrontendEnvErrors({
    VITE_API_URL: "https://streaky-lordly-nu.ngrok-free.dev",
    VITE_SKIP_AUTH: "true",
    VITE_MSG91_OTP_ENABLED: "false",
  })
  assert.ok(errors.some((line) => line.includes("ngrok")))
  assert.ok(errors.some((line) => line.includes("VITE_SKIP_AUTH")))
  assert.ok(errors.some((line) => line.includes("VITE_MSG91_OTP_ENABLED")))
  assert.ok(errors.some((line) => line.includes("VITE_MSG91_WIDGET_ID")))
})

test("rejects http localhost", () => {
  const errors = productionFrontendEnvErrors({
    ...ok,
    VITE_API_URL: "http://localhost:8000",
  })
  assert.equal(errors.length, 1)
  assert.match(errors[0], /https/)
})
