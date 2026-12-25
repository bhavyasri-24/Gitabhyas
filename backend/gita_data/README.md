# Gita data for API (Docker / backend-only deploy)

Render Docker builds use `backend/` as context; confusion + show-window logic reads from here.

**Source of truth:** repo `data/verse.json` and curated `data/bg-confusing-shlokas-list.md`.

The API loads **`confusion-groups.json`** (built from that markdown). Regenerate after list edits:

```bash
python scripts/build_confusion_groups.py
python scripts/build_confusion_anchor_map.py
```

`confusion-groups.json` — similarity pairs/groups from markdown.  
`confusion-anchor-map.json` — **sparse** dict (~282 entries): only ślokas with partners.  
`byRef` / `byVerseOrder` for O(1) lookup; use `window_has_confusion_anchor()` on the 5-verse Show window.

That writes **`gita_data/` only** (never `frontend/public/` or shared `data/verse.json` folder). Also copy verse corpus when it changes:

```bash
cp ../data/verse.json gita_data/
```

Local dev usually uses repo `data/` directly via `app/gita_paths.py`.