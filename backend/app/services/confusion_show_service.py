from __future__ import annotations

from app.services import confusion_anchor_map, gita_corpus_service
from app.services.confusion_hints import hint_text_for_group_id


class AnchorChapterBeyondAccessError(Exception):
    """Anchor śloka chapter exceeds the user's max_chapter entitlement."""

    def __init__(self, chapter: int, max_chapter: int) -> None:
        self.chapter = chapter
        self.max_chapter = max_chapter
        super().__init__(f"chapter {chapter} > max_chapter {max_chapter}")


def _confusion_orders_in_window(window: list[int]) -> list[int]:
    """Verse orders in the Show bar that have a confusion group (anchor map)."""
    return confusion_anchor_map.confusion_anchor_orders_in_window(window)


def _block_for_ref(
    chapter: int,
    verse: int,
    window_set: set[int],
    max_chapter: int,
) -> dict[str, object] | None:
    entry = confusion_anchor_map.anchor_entry(chapter, verse)
    if entry is None:
        return None
    orders = confusion_anchor_map.show_verse_orders_for_anchor(
        chapter,
        verse,
        max_chapter,
    )
    if len(orders) < 2:
        return None
    group_id = str(entry.get("mergedGroupId") or entry.get("anchorRef") or "anchor")
    return {
        "group_id": group_id,
        "verse_orders": orders,
        "in_window_orders": [o for o in orders if o in window_set],
        "hint": hint_text_for_group_id(group_id),
    }


def _confusion_blocks_for_show(
    anchor: gita_corpus_service.VerseRef,
    window: list[int],
    max_chapter: int,
) -> list[dict[str, object]]:
    """Blocks for practice anchor (if on map) plus any other map ślokas in the 5-bar."""
    window_set = set(window)
    blocks: list[dict[str, object]] = []
    seen_group_ids: set[str] = set()

    def add_block(chapter: int, verse: int) -> None:
        block = _block_for_ref(chapter, verse, window_set, max_chapter)
        if block is None:
            return
        gid = str(block["group_id"])
        if gid in seen_group_ids:
            return
        seen_group_ids.add(gid)
        blocks.append(block)

    add_block(anchor.chapter, anchor.verse)

    for order in window:
        ref = gita_corpus_service.verse_by_order(order)
        if ref is None:
            continue
        if ref.chapter == anchor.chapter and ref.verse == anchor.verse:
            continue
        if confusion_anchor_map.anchor_entry(ref.chapter, ref.verse) is None:
            continue
        add_block(ref.chapter, ref.verse)

    return blocks


def _anchor_group_orders(
    anchor: gita_corpus_service.VerseRef | None,
    max_chapter: int,
) -> list[int]:
    if anchor is None:
        return []
    orders = confusion_anchor_map.show_verse_orders_for_anchor(
        anchor.chapter,
        anchor.verse,
        max_chapter,
    )
    return orders if len(orders) >= 2 else []


def build_show_for_anchor(
    anchor_verse_order: int,
    max_chapter: int,
) -> dict[str, object]:
    anchor = gita_corpus_service.verse_by_order(anchor_verse_order)
    if anchor is not None and anchor.chapter > max_chapter:
        raise AnchorChapterBeyondAccessError(anchor.chapter, max_chapter)
    window = gita_corpus_service.show_window_verse_orders(
        anchor_verse_order,
        max_chapter,
    )
    if anchor is None:
        return {
            "window_verse_orders": window,
            "confusion_group_verse_orders": [],
            "show_confusion_panel": False,
            "confusion_in_window_orders": [],
            "confusion_groups": [],
        }

    confusion_groups = _confusion_blocks_for_show(anchor, window, max_chapter)
    in_window = _confusion_orders_in_window(window)
    anchor_orders = _anchor_group_orders(anchor, max_chapter)
    show_panel = len(confusion_groups) > 0

    return {
        "window_verse_orders": window,
        "confusion_group_verse_orders": anchor_orders,
        "show_confusion_panel": show_panel,
        "confusion_in_window_orders": in_window,
        "confusion_groups": confusion_groups,
    }