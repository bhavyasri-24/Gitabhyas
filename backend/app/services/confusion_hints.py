"""Look up curator hints from confusion-groups.json (incl. merged synthetic ids)."""

from __future__ import annotations

from functools import lru_cache

from app.gita_paths import CONFUSION_GROUPS_JSON_PATH
from app.services.confusion_list_io import load_groups_payload


@lru_cache(maxsize=1)
def _hints_by_source_group_id() -> dict[str, str]:
    payload = load_groups_payload(CONFUSION_GROUPS_JSON_PATH)
    return {g["id"]: str(g["hint"]) for g in payload["groups"] if g.get("hint")}


def hint_text_for_group_id(group_id: str) -> str | None:
    """Hint for `c12` or merged `c0+c1`; joins multiple hints with a middle dot."""
    if not group_id or group_id in ("anchor",):
        return None
    by_id = _hints_by_source_group_id()
    if group_id in by_id:
        return by_id[group_id]
    parts = [p.strip() for p in group_id.split("+") if p.strip()]
    if not parts:
        return None
    hints = [by_id[p] for p in parts if p in by_id]
    if not hints:
        return None
    if len(hints) == 1:
        return hints[0]
    return " · ".join(hints)