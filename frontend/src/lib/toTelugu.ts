/**
 * Devanagari → Telugu for Gita verse text (Unicode block offset + a few fixes).
 * Leaves Latin digits, punctuation, and whitespace unchanged.
 */
const DEV_START = 0x0900
const DEV_END = 0x097f
const OFFSET = 0x0c00 - 0x0900 // 0x0300

/** Characters that do not map cleanly with a flat offset. */
const SPECIAL: Record<string, string> = {
  '\u0901': '\u0C01', // candrabindu
  '\u0902': '\u0C02', // anusvara
  '\u0903': '\u0C03', // visarga
  '\u093C': '', // nukta — drop for Telugu display
  '\u094D': '\u0C4D', // virama
  '\u0964': '।', // danda (keep)
  '\u0965': '॥', // double danda
}

export function toTelugu(input: string): string {
  let out = ''
  for (const ch of input) {
    if (SPECIAL[ch] !== undefined) {
      out += SPECIAL[ch]
      continue
    }
    const code = ch.codePointAt(0)!
    if (code >= DEV_START && code <= DEV_END) {
      const mapped = code + OFFSET
      if (mapped >= 0x0c00 && mapped <= 0x0c7f) {
        out += String.fromCodePoint(mapped)
        continue
      }
    }
    out += ch
  }
  return out
}
