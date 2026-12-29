import type { GitaScript, ParsedVerse } from './types'

export type VerseCorpus = {
  verses: ParsedVerse[]
  script: GitaScript
}

let cached: VerseCorpus | null = null
let inflight: Promise<VerseCorpus> | null = null

/** Start fetch + parse as early as app boot (parallel with auth refresh). */
export function prefetchVerseCorpus(loader: () => Promise<VerseCorpus>): void {
  if (cached || inflight) return
  inflight = loader()
    .then((result) => {
      cached = result
      inflight = null
      return result
    })
    .catch((err) => {
      inflight = null
      throw err
    })
}

export function getVerseCorpusSync(): VerseCorpus | null {
  return cached
}

export async function loadVerseCorpusCached(loader: () => Promise<VerseCorpus>): Promise<VerseCorpus> {
  if (cached) return cached
  if (inflight) return inflight
  prefetchVerseCorpus(loader)
  return inflight!
}