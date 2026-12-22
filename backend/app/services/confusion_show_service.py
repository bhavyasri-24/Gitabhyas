from __future__ import annotations

from app.services import confusion_index_service, gita_corpus_service


def build_show_for_anchor(
    anchor_verse_order: int,
    max_chapter: int,
) -> dict[str, object]:
    anchor = gita_corpus_service.verse_by_order(anchor_verse_order)
    if anchor is None:
        window = gita_corpus_service.show_window_verse_orders(
            anchor_verse_order,
            max_chapter,
        )
        return {
            "window_verse_orders": window,
            "confusion_group_verse_orders": [],
            "show_confusion_panel": False,
            "confusion_in_window_orders": [],
        }

    window = gita_corpus_service.show_window_verse_orders(
        anchor_verse_order,
        max_chapter,
    )
    group = confusion_index_service.group_for_chapter_verse(anchor.chapter, anchor.verse)
    show_panel = group is not None and len(group.refs) >= 2
    group_orders = (
        confusion_index_service.group_verse_orders(group) if show_panel and group else []
    )
    group_orders = confusion_index_service.filter_group_orders_for_max_chapter(
        group_orders,
        max_chapter,
    )
    show_panel = len(group_orders) >= 2
    group_set = set(group_orders)
    in_window = [o for o in window if o in group_set] if show_panel else []

    return {
        "window_verse_orders": window,
        "confusion_group_verse_orders": group_orders,
        "show_confusion_panel": show_panel,
        "confusion_in_window_orders": in_window,
    }