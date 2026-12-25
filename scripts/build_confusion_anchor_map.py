#!/usr/bin/env python3
"""Build sparse confusion-anchor-map.json (confusion ślokas only, with partners)."""

from __future__ import annotations

import json
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
BACKEND_ROOT = REPO_ROOT / "backend"
sys.path.insert(0, str(BACKEND_ROOT))

from app.services.confusion_anchor_map import build_anchor_map_payload  # noqa: E402

OUT = BACKEND_ROOT / "gita_data" / "confusion-anchor-map.json"


def main() -> None:
    # Clear caches if rebuilding in same interpreter
    from app.services import confusion_anchor_map as cam

    cam._load_raw.cache_clear()
    cam.anchors_by_ref.cache_clear()
    cam.anchors_by_verse_order.cache_clear()

    payload = build_anchor_map_payload()
    body = json.dumps(payload, ensure_ascii=False, indent=2) + "\n"
    OUT.write_text(body, encoding="utf-8")
    print(f"Wrote {payload['entryCount']} anchors (sparse) -> {OUT}")


if __name__ == "__main__":
    main()