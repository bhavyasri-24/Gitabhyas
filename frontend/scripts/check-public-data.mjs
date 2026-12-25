/** Fail the web build if paid-only corpus files appear under public/data/. */

import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const FORBIDDEN = new Set([
  "confusion-groups.json",
  "bg-confusing-shlokas-list.md",
  "confusion.json",
])

const here = path.dirname(fileURLToPath(import.meta.url))
const publicData = path.join(here, "..", "public", "data")

export function forbiddenPublicDataFiles(dir = publicData) {
  if (!fs.existsSync(dir)) return []
  const names = fs.readdirSync(dir)
  return names.filter((name) => FORBIDDEN.has(name))
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))

if (isMain) {
  const found = forbiddenPublicDataFiles()
  if (found.length) {
    console.error(
      `Remove from frontend/public/data (backend-only): ${found.join(", ")}`,
    )
    process.exit(1)
  }
}