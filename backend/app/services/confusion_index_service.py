from __future__ import annotations

import re
from dataclasses import dataclass
from functools import lru_cache

from app.gita_paths import CONFUSION_LIST_MD_PATH
from app.services import gita_corpus_service

_GROUP_LINE = re.compile(r"^\*\s+\*\*([^*]+)\*\*")
_REF = re.compile(r"^(\d+)\s*\.\s*(\d+)$")


@dataclass(frozen=True)
class ConfusionGroup:
    id: str
    refs: tuple[str, ...]


def normalize_ref(raw: str) -> str | None:
    m = _REF.match(raw.strip())
    if not m:
        return None
    return f"{int(m.group(1))}.{int(m.group(2))}"


def parse_confusion_markdown(markdown: str) -> tuple[ConfusionGroup, ...]:
    groups: list[ConfusionGroup] = []
    idx = 0
    for line in markdown.splitlines():
        match = _GROUP_LINE.match(line)
        if not match:
            continue
        refs = [normalize_ref(part) for part in match.group(1).split(",")]
        clean = tuple(r for r in refs if r is not None)
        if len(clean) < 2:
            continue
        groups.append(ConfusionGroup(id=f"c{idx}", refs=clean))
        idx += 1
    return tuple(groups)


@lru_cache(maxsize=1)
def load_groups() -> tuple[ConfusionGroup, ...]:
    text = CONFUSION_LIST_MD_PATH.read_text(encoding="utf-8")
    return parse_confusion_markdown(text)


@lru_cache(maxsize=1)
def ref_to_group_id() -> dict[str, str]:
    out: dict[str, str] = {}
    for group in load_groups():
        for ref in group.refs:
            out[ref] = group.id
    return out


def group_for_chapter_verse(chapter: int, verse: int) -> ConfusionGroup | None:
    key = f"{chapter}.{verse}"
    group_id = ref_to_group_id().get(key)
    if not group_id:
        return None
    for group in load_groups():
        if group.id == group_id:
            return group
    return None


def group_verse_orders(group: ConfusionGroup) -> list[int]:
    by_ref = gita_corpus_service.ref_to_verse()
    seen: set[int] = set()
    out: list[int] = []
    for ref in group.refs:
        row = by_ref.get(ref)
        if row is None or row.verse_order in seen:
            continue
        seen.add(row.verse_order)
        out.append(row.verse_order)
    return out


def all_confusion_verse_orders() -> list[int]:
    by_ref = gita_corpus_service.ref_to_verse()
    orders: set[int] = set()
    for ref in ref_to_group_id():
        row = by_ref.get(ref)
        if row is not None:
            orders.add(row.verse_order)
    return sorted(orders)


def confusion_verse_orders_for_max_chapter(max_chapter: int) -> list[int]:
    """Confusion-list verse orders limited to chapters 1..max_chapter (trial = 5)."""
    out: list[int] = []
    for order in all_confusion_verse_orders():
        ref = gita_corpus_service.verse_by_order(order)
        if ref is not None and ref.chapter <= max_chapter:
            out.append(order)
    return out


def filter_group_orders_for_max_chapter(
    group_orders: list[int],
    max_chapter: int,
) -> list[int]:
    out: list[int] = []
    for order in group_orders:
        ref = gita_corpus_service.verse_by_order(order)
        if ref is not None and ref.chapter <= max_chapter:
            out.append(order)
    return out