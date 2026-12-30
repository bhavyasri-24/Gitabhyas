from __future__ import annotations

from app.services import confusion_anchor_map, gita_corpus_service
from app.services.confusion_show_blocks import block_dedupe_key, blocks_for_anchor_entry


class AnchorChapterBeyondAccessError(Exception):
    """Anchor śloka chapter exceeds the user's max_chapter entitlement."""

    def __init__(self, chapter: int, max_chapter: int) -> None:
        self.chapter = chapter
        self.max_chapter = max_chapter
        super().__init__(f"chapter {chapter} > max_chapter {max_chapter}")


def _confusion_orders_in_window(window: list[int]) -> list[int]:
    """Verse orders in the Show bar that have a confusion group (anchor map)."""
    return confusion_anchor_map.confusion_anchor_orders_in_window(window)


def _confusion_blocks_for_show(
    window: list[int],
    max_chapter: int,
) -> list[dict[str, object]]:
    """One block per curator hint line / source group — not merged c2+c3 panels."""
    window_set = set(window)
    blocks: list[dict[str, object]] = []
    seen_keys: set[tuple[str, tuple[int, ...]]] = set()

    def add_blocks_for_window_verse(ref: gita_corpus_service.VerseRef) -> None:
        entry = confusion_anchor_map.anchor_entry(ref.chapter, ref.verse)
        if entry is None:
            return
        # Gate each group as if practice reached this śloka (it is in the 5-verse Show bar).
        gate_order = ref.verse_order
        for block in blocks_for_anchor_entry(
            entry,
            window_set=window_set,
            max_chapter=max_chapter,
            gate_verse_order=gate_order,
        ):
            key = block_dedupe_key(block)
            if key in seen_keys:
                continue
            seen_keys.add(key)
            blocks.append(block)

    for order in window:
        ref = gita_corpus_service.verse_by_order(order)
        if ref is None:
            continue
        add_blocks_for_window_verse(ref)

    def _min_order(block: dict[str, object]) -> int:
        orders = block.get("verse_orders")
        if isinstance(orders, list) and orders:
            return min(int(o) for o in orders)
        return 10**9

    blocks.sort(key=_min_order)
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

    confusion_groups = _confusion_blocks_for_show(window, max_chapter)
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