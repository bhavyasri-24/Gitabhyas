"""Build per-hint confusion blocks from anchor-map confusingLines (no merged synthetic groups)."""

from __future__ import annotations

from app.services import confusion_index_service, gita_corpus_service
from app.services.confusion_hint_match import (
    confusion_row_ready_at_anchor,
    resolve_refs_for_confusing_line,
)
from app.services.confusion_hints import hint_telugu_for_group_id, hint_text_for_group_id
from app.services.devanagari_telugu import devanagari_to_telugu


def block_dedupe_key(block: dict[str, object]) -> tuple[str, tuple[int, ...]]:
    """Same curator group + same śloka set → one panel (e.g. 3.40 & 3.42 both map c40)."""
    gid = str(block["group_id"])
    base = gid.split("#", 1)[0]
    orders = block.get("verse_orders")
    if not isinstance(orders, list):
        return base, ()
    return base, tuple(int(o) for o in orders)


def _verse_orders_for_refs(refs: list[str], max_chapter: int) -> list[int]:
    by_ref = gita_corpus_service.ref_to_verse()
    orders: list[int] = []
    seen: set[int] = set()
    for raw in refs:
        ref = str(raw).strip()
        row = by_ref.get(ref)
        if row is None or row.chapter > max_chapter:
            continue
        if row.verse_order in seen:
            continue
        seen.add(row.verse_order)
        orders.append(row.verse_order)
    return orders


def _anchor_focus_order(entry: dict[str, object]) -> int | None:
    raw = entry.get("anchorVerseOrder")
    if raw is None:
        return None
    try:
        return int(raw)
    except (TypeError, ValueError):
        return None


def _block(
    *,
    group_id: str,
    hint: str,
    hint_te: str | None,
    verse_orders: list[int],
    window_set: set[int],
    focus_verse_order: int | None,
) -> dict[str, object]:
    focus = focus_verse_order if focus_verse_order in verse_orders else None
    return {
        "group_id": group_id,
        "verse_orders": verse_orders,
        "in_window_orders": [o for o in verse_orders if o in window_set],
        "focus_verse_order": focus,
        "hint": hint,
        "hint_te": hint_te,
    }


def blocks_for_anchor_entry(
    entry: dict[str, object],
    *,
    window_set: set[int],
    max_chapter: int,
    gate_verse_order: int,
) -> list[dict[str, object]]:
    """One panel per confusingLines row (full hint; `/` → multiple lines in the same panel)."""
    focus_order = _anchor_focus_order(entry)
    lines = entry.get("confusingLines")
    if isinstance(lines, list) and lines:
        out: list[dict[str, object]] = []
        for line in lines:
            if not isinstance(line, dict):
                continue
            gid = str(line.get("groupId") or "").strip()
            hint_dev = str(line.get("confusingLine") or "").strip()
            refs = line.get("refs")
            if not gid or not hint_dev or not isinstance(refs, list):
                continue
            clean_refs = [str(r).strip() for r in refs if r]
            resolved_refs = resolve_refs_for_confusing_line(
                hint_dev,
                clean_refs,
                max_chapter=max_chapter,
            )
            curator_orders = _verse_orders_for_refs(clean_refs, max_chapter)
            orders = _verse_orders_for_refs(resolved_refs, max_chapter)
            if len(orders) < 2:
                continue
            if not confusion_row_ready_at_anchor(
                hint=hint_dev,
                refs=resolved_refs,
                verse_orders=orders,
                curator_verse_orders=curator_orders,
                gate_verse_order=gate_verse_order,
            ):
                continue
            out.append(
                _block(
                    group_id=gid,
                    hint=hint_dev,
                    hint_te=hint_telugu_for_group_id(gid) or devanagari_to_telugu(hint_dev),
                    verse_orders=orders,
                    window_set=window_set,
                    focus_verse_order=focus_order,
                )
            )
        return out

    merged_id = str(entry.get("mergedGroupId") or entry.get("anchorRef") or "").strip()
    show_orders = entry.get("showVerseOrders")
    if not merged_id or not isinstance(show_orders, list):
        return []
    orders = confusion_index_service.filter_group_orders_for_max_chapter(
        [int(o) for o in show_orders],
        max_chapter,
    )
    if len(orders) < 2:
        return []
    hint = hint_text_for_group_id(merged_id)
    hint_te = hint_telugu_for_group_id(merged_id)
    if not hint:
        return []
    refs = [f"{v.chapter}.{v.verse}" for v in (gita_corpus_service.verse_by_order(o) for o in orders)]
    refs = [r for r in refs if r]
    resolved_refs = resolve_refs_for_confusing_line(hint, refs, max_chapter=max_chapter)
    curator_orders = orders
    orders = _verse_orders_for_refs(resolved_refs, max_chapter)
    if len(orders) < 2 or not confusion_row_ready_at_anchor(
        hint=hint,
        refs=resolved_refs,
        verse_orders=orders,
        curator_verse_orders=curator_orders,
        gate_verse_order=gate_verse_order,
    ):
        return []
    return [
        _block(
            group_id=merged_id.split("+", 1)[0],
            hint=hint,
            hint_te=hint_te,
            verse_orders=orders,
            window_set=window_set,
            focus_verse_order=focus_order,
        )
    ]