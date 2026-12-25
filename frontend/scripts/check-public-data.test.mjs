import assert from "node:assert/strict"
import test from "node:test"
import { forbiddenPublicDataFiles } from "./check-public-data.mjs"

test("public data has no confusion corpus files", () => {
  assert.deepEqual(forbiddenPublicDataFiles(), [])
})