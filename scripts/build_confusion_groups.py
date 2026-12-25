#!/usr/bin/env python3
"""Build data/confusion-groups.json from bg-confusing-shlokas-list.md."""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
BACKEND_ROOT = REPO_ROOT / "backend"
sys.path.insert(0, str(BACKEND_ROOT))

from app.services.confusion_list_io import (  # noqa: E402
    build_groups_payload,
    read_confusion_markdown,
)

DATA_DIR = REPO_ROOT / "data"
MD_PATH = DATA_DIR / "bg-confusing-shlokas-list.md"
GITA_DATA_JSON = BACKEND_ROOT / "gita_data" / "confusion-groups.json"


def main() -> None:
    markdown = read_confusion_markdown(MD_PATH)
    payload = build_groups_payload(
        markdown,
        source_file="bg-confusing-shlokas-list.md",
        generated_at=datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
    )
    body = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"
    GITA_DATA_JSON.parent.mkdir(parents=True, exist_ok=True)
    GITA_DATA_JSON.write_text(body, encoding="utf-8")
    groups = payload["groups"]
    refs = sum(len(g["refs"]) for g in groups)
    print(f"Wrote {len(groups)} groups ({refs} refs) -> {GITA_DATA_JSON}")
    print("(backend only — do not copy into frontend/public)")


if __name__ == "__main__":
    main()