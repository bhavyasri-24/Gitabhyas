"""Per-śloka confusion map (sparse): only ślokas with ≥1 related partner."""

from __future__ import annotations

import json
from functools import lru_cache
from typing import Any

from app.gita_paths import CONFUSION_ANCHOR_MAP_JSON_PATH
from app.services import confusion_index_service, gita_corpus_service

_SCHEMA_VERSION = 3


def _ref_key(chapter: int, verse: int) -> str:
    return f"{chapter}.{verse}"


def related_refs_for_anchor(chapter: int, verse: int) -> tuple[str, ...]:
    merged = confusion_index_service.union_group_for_chapter_verse(chapter, verse)
    if merged is None:
        return ()
    anchor = _ref_key(chapter, verse)
    return tuple(r for r in merged.refs if r != anchor)


def show_refs_for_anchor(chapter: int, verse: int) -> tuple[str, ...]:
    merged = confusion_index_service.union_group_for_chapter_verse(chapter, verse)
    if merged is None:
        return ()
    return merged.refs


def merged_group_id_for_anchor(chapter: int, verse: int) -> str | None:
    merged = confusion_index_service.union_group_for_chapter_verse(chapter, verse)
    return merged.id if merged else None


def _entry_for_anchor(chapter: int, verse: int) -> dict[str, Any] | None:
    related = related_refs_for_anchor(chapter, verse)
    show_refs = show_refs_for_anchor(chapter, verse)
    if len(show_refs) < 2 or not related:
        return None

    by_ref = gita_corpus_service.ref_to_verse()
    anchor_key = _ref_key(chapter, verse)
    row = by_ref.get(anchor_key)
    if row is None:
        return None

    show_orders: list[int] = []
    for ref in show_refs:
        v = by_ref.get(ref)
        if v is not None:
            show_orders.append(v.verse_order)
    related_orders: list[int] = []
    for ref in related:
        v = by_ref.get(ref)
        if v is not None:
            related_orders.append(v.verse_order)

    return {
        "anchorRef": anchor_key,
        "anchorVerseOrder": row.verse_order,
        "relatedRefs": list(related),
        "relatedVerseOrders": related_orders,
        "showRefs": list(show_refs),
        "showVerseOrders": show_orders,
        "mergedGroupId": merged_group_id_for_anchor(chapter, verse),
    }


def build_anchor_map_payload() -> dict[str, Any]:
    """Sparse map: only anchors with at least one related confusion śloka."""
    by_ref: dict[str, dict[str, Any]] = {}

    for row in gita_corpus_service.load_corpus():
        entry = _entry_for_anchor(row.chapter, row.verse)
        if entry is None:
            continue
        by_ref[entry["anchorRef"]] = entry

    return {
        "schemaVersion": _SCHEMA_VERSION,
        "entryCount": len(by_ref),
        "byRef": by_ref,
    }


@lru_cache(maxsize=1)
def _load_raw() -> dict[str, Any]:
    if not CONFUSION_ANCHOR_MAP_JSON_PATH.is_file():
        return build_anchor_map_payload()
    data = json.loads(CONFUSION_ANCHOR_MAP_JSON_PATH.read_text(encoding="utf-8"))
    version = data.get("schemaVersion")
    if version not in (_SCHEMA_VERSION, 2, 1):
        raise ValueError(f"Unsupported confusion anchor map schema: {version}")
    if version == 1:
        sparse_ref: dict[str, dict[str, Any]] = {}
        corpus_ref = gita_corpus_service.ref_to_verse()
        for ref, entry in data.get("byRef", {}).items():
            if not entry.get("relatedRefs"):
                continue
            row = corpus_ref.get(ref)
            patched = {
                **entry,
                "anchorRef": ref,
                "anchorVerseOrder": row.verse_order if row else entry.get("anchorVerseOrder"),
            }
            sparse_ref[ref] = patched
        return {
            "schemaVersion": _SCHEMA_VERSION,
            "entryCount": len(sparse_ref),
            "byRef": sparse_ref,
        }
    by_ref = data.get("byRef", {})
    return {
        "schemaVersion": _SCHEMA_VERSION,
        "entryCount": data.get("entryCount", len(by_ref)),
        "byRef": by_ref,
    }


@lru_cache(maxsize=1)
def anchors_by_ref() -> dict[str, dict[str, Any]]:
    return dict(_load_raw()["byRef"])


@lru_cache(maxsize=1)
def anchors_by_verse_order() -> dict[int, dict[str, Any]]:
    out: dict[int, dict[str, Any]] = {}
    for entry in anchors_by_ref().values():
        order = entry.get("anchorVerseOrder")
        if order is not None:
            out[int(order)] = entry
    return out


def anchor_entry(chapter: int, verse: int) -> dict[str, Any] | None:
    return anchors_by_ref().get(_ref_key(chapter, verse))


def anchor_entry_for_order(verse_order: int) -> dict[str, Any] | None:
    return anchors_by_verse_order().get(verse_order)


def window_has_confusion_anchor(window_verse_orders: list[int]) -> bool:
    """True if any śloka in the 5-verse Show window has a confusion group."""
    by_order = anchors_by_verse_order()
    return any(order in by_order for order in window_verse_orders)


def confusion_anchor_orders_in_window(window_verse_orders: list[int]) -> list[int]:
    """Verse orders in the window that have a non-empty confusion map entry."""
    by_order = anchors_by_verse_order()
    return [order for order in window_verse_orders if order in by_order]


def show_verse_orders_for_anchor(
    chapter: int,
    verse: int,
    max_chapter: int,
) -> list[int]:
    entry = anchor_entry(chapter, verse)
    if not entry or not entry.get("showVerseOrders"):
        return []
    orders = list(entry["showVerseOrders"])
    return confusion_index_service.filter_group_orders_for_max_chapter(
        orders,
        max_chapter,
    )