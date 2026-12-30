"""Look up curator hints from confusion-groups.json (incl. merged synthetic ids)."""

from __future__ import annotations

from functools import lru_cache

from app.gita_paths import CONFUSION_GROUPS_JSON_PATH
from app.services.confusion_list_io import load_groups_payload


def _join_hints(parts: list[str], sep: str) -> str | None:
    if not parts:
        return None
    if len(parts) == 1:
        return parts[0]
    return sep.join(parts)


def _merge_hint_for_group_id(by_id: dict[str, str], group_id: str) -> str | None:
    if group_id in by_id:
        return by_id[group_id]
    parts = [p.strip() for p in group_id.split("+") if p.strip()]
    if not parts:
        return None
    hints = [by_id[p] for p in parts if p in by_id]
    return _join_hints(hints, " · ")


@lru_cache(maxsize=1)
def _hints_by_source_group_id() -> dict[str, str]:
    payload = load_groups_payload(CONFUSION_GROUPS_JSON_PATH)
    return {g["id"]: str(g["hint"]) for g in payload["groups"] if g.get("hint")}


@lru_cache(maxsize=1)
def _hints_te_by_source_group_id() -> dict[str, str]:
    payload = load_groups_payload(CONFUSION_GROUPS_JSON_PATH)
    return {g["id"]: str(g["hint_te"]) for g in payload["groups"] if g.get("hint_te")}


def hint_text_for_group_id(group_id: str) -> str | None:
    """Devanagari (or legacy IAST) hint for `c12` or merged `c0+c1`."""
    if not group_id or group_id in ("anchor",):
        return None
    return _merge_hint_for_group_id(_hints_by_source_group_id(), group_id)


def hint_telugu_for_group_id(group_id: str) -> str | None:
    """Telugu hint for `c12` or merged `c0+c1`."""
    if not group_id or group_id in ("anchor",):
        return None
    merged = _merge_hint_for_group_id(_hints_te_by_source_group_id(), group_id)
    if merged:
        return merged
    return None