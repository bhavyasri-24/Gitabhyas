"""Load verse + confusion data into process memory at startup (first Show stays fast)."""

from __future__ import annotations

import logging

log = logging.getLogger("gitabhyas")


def warmup_gita_data() -> None:
    from app.services import confusion_anchor_map, confusion_index_service, gita_corpus_service

    gita_corpus_service.load_corpus()
    gita_corpus_service.ref_to_verse()
    gita_corpus_service.order_to_verse()
    gita_corpus_service.order_to_index()
    confusion_index_service.load_groups()
    confusion_anchor_map.anchors_by_ref()
    confusion_anchor_map.anchors_by_verse_order()
    log.info(
        "Gita data warmed: %s verses, %s confusion anchors",
        len(gita_corpus_service.load_corpus()),
        len(confusion_anchor_map.anchors_by_ref()),
    )