# Telugu verse text (BG-Telugu.pdf → Unicode → app)

## Status

`data/BG-Telugu.pdf` is set in **Priyaanka** (Anu family). Normal PDF extract is not Unicode.

### Conversion path that works

Use **IndicPDF** Anu/Priyaanka → Unicode (same pipeline as [indicpdf.in/anu-telugu-to-unicode](https://www.indicpdf.in/anu-telugu-to-unicode)):

```bash
# From repo root — splits PDF into 5-page chunks (free tier limit) and downloads .docx + .txt
python tools/verse_telugu/convert_via_indicpdf.py
```

**Free limits (no account):** 5 pages **per day** (India midnight reset).  
**With free account:** up to 15 pages/month (see site for paid).

Edit page range in the script if needed:

- `START_PAGE_1BASED = 11` (chapter 1 area per TOC)
- `END_PAGE_1BASED = 41` (through chapter 5 area)

Outputs:

- `data/bg_telugu_unicode_chunks/chunk_XX_unicode.docx`
- `data/bg_telugu_unicode_chunks/chunk_XX_unicode.txt`
- `data/bg_telugu_ch1-5_unicode.txt` (merged, when chunks succeed)

### Already converted (sample)

First successful free run: **pages 11–15** →  

`data/bg_telugu_unicode_chunks/chunk_01_unicode.txt`  

(Real Unicode Telugu: uvachas + numbered ślokas.)

### Then into the app

1. Finish converting remaining chunks (account **or** continue after daily reset).
2. Align lines to `verse_order` → build `frontend/public/data/verse_telugu.json`  
   (schema: `verse_telugu.schema.json`).
3. App loads Telugu automatically when ch 1–5 are covered (`loadVerses.ts`).

### Maps (local)

- `maps/TELAnu2Uni.map` / `.tec` — SIL “Telegu Anu” TECkit map (needs TECkit native lib to run in Python).
- `maps/anu-mapping.csv` — Anu7/6 glyph table (naive longest-match is **not** good enough alone; IndicPDF path is preferred).

### Why not auto Devanagari→Telugu?

That mapping invents wrong spellings. Prefer this Unicode export from the Telugu book PDF.
