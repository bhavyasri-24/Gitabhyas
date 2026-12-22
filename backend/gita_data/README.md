# Gita data for API (Docker / backend-only deploy)

Render Docker builds use `backend/` as context; confusion + show-window logic reads from here.

**Source of truth:** repo `data/verse.json` and `data/bg-confusing-shlokas-list.md`.

When those change, refresh this folder:

```bash
cp ../data/verse.json ../data/bg-confusing-shlokas-list.md gita_data/
```

Local dev usually uses repo `data/` directly via `app/gita_paths.py`.