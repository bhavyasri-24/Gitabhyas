#!/usr/bin/env python3
"""Build confusion-groups.json + confusion-anchor-map.json from data/updated_confusion_devnagri.json."""

from __future__ import annotations

import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
BACKEND_ROOT = REPO_ROOT / "backend"
DATA_DIR = REPO_ROOT / "data"
SOURCE = DATA_DIR / "updated_confusion_devnagri.json"
GITA_DATA = BACKEND_ROOT / "gita_data"
GROUPS_OUT = GITA_DATA / "confusion-groups.json"
ANCHOR_OUT = GITA_DATA / "confusion-anchor-map.json"

sys.path.insert(0, str(BACKEND_ROOT))

from app.services.devanagari_telugu import devanagari_to_telugu  # noqa: E402

_GROUP_ID_RE = re.compile(r"^c(\d+)$")


def _group_sort_key(gid: str) -> tuple[int, str]:
    m = _GROUP_ID_RE.match(gid)
    return (int(m.group(1)) if m else 10_000, gid)


def _extract_groups(by_ref: dict) -> dict[str, dict]:
    """groupId -> {refs: sorted list, hint: devanagari line}."""
    groups: dict[str, dict] = {}
    for entry in by_ref.values():
        for line in entry.get("confusingLines") or []:
            gid = str(line.get("groupId") or "").strip()
            hint = str(line.get("confusingLine") or "").strip()
            refs = line.get("refs")
            if not gid or not hint or not isinstance(refs, list):
                continue
            clean_refs = sorted({str(r).strip() for r in refs if r})
            if len(clean_refs) < 2:
                continue
            prev = groups.get(gid)
            if prev is None:
                groups[gid] = {"refs": clean_refs, "hint": hint}
                continue
            if prev["refs"] != clean_refs:
                merged = sorted(set(prev["refs"]) | set(clean_refs))
                groups[gid]["refs"] = merged
            if prev["hint"] != hint and len(hint) > len(prev["hint"]):
                groups[gid]["hint"] = hint
    return groups


def main() -> None:
    if not SOURCE.is_file():
        raise SystemExit(f"Missing {SOURCE}")

    raw = json.loads(SOURCE.read_text(encoding="utf-8"))
    if raw.get("schemaVersion") != 3 or "byRef" not in raw:
        raise SystemExit("Expected updated_confusion_devnagri.json schemaVersion 3 with byRef")

    by_ref = raw["byRef"]
    extracted = _extract_groups(by_ref)
    ordered_ids = sorted(extracted.keys(), key=_group_sort_key)

    ref_to_group: dict[str, str] = {}
    group_rows: list[dict] = []
    for gid in ordered_ids:
        row = extracted[gid]
        refs = row["refs"]
        hint = row["hint"]
        hint_te = devanagari_to_telugu(hint)
        group_rows.append(
            {
                "id": gid,
                "refs": refs,
                "hint": hint,
                "hint_te": hint_te,
            }
        )
        for ref in refs:
            ref_to_group[ref] = gid

    generated_at = datetime.now(timezone.utc).replace(microsecond=0).isoformat()
    groups_payload = {
        "schemaVersion": 2,
        "source": "updated_confusion_devnagri.json",
        "generatedAt": generated_at,
        "groupCount": len(group_rows),
        "refCount": len(ref_to_group),
        "groups": group_rows,
        "refToGroupId": ref_to_group,
    }

    GITA_DATA.mkdir(parents=True, exist_ok=True)
    GROUPS_OUT.write_text(
        json.dumps(groups_payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    anchor_payload = {
        "schemaVersion": 3,
        "entryCount": raw.get("entryCount", len(by_ref)),
        "groupCount": raw.get("groupCount", len(ordered_ids)),
        "source": "updated_confusion_devnagri.json",
        "generatedAt": generated_at,
        "byRef": by_ref,
    }
    ANCHOR_OUT.write_text(
        json.dumps(anchor_payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    print(f"Wrote {len(group_rows)} groups -> {GROUPS_OUT}")
    print(f"Wrote {len(by_ref)} anchor entries -> {ANCHOR_OUT}")


if __name__ == "__main__":
    main()