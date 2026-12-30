from __future__ import annotations

import json
from dataclasses import dataclass
from functools import lru_cache

from app.gita_paths import VERSE_JSON_PATH


@dataclass(frozen=True)
class VerseRef:
    chapter: int
    verse: int
    verse_order: int


def _normalize_ref_key(chapter: int, verse: int) -> str:
    return f"{chapter}.{verse}"


@lru_cache(maxsize=1)
def load_corpus() -> tuple[VerseRef, ...]:
    raw = json.loads(VERSE_JSON_PATH.read_text(encoding="utf-8"))
    rows: list[VerseRef] = []
    for item in raw:
        rows.append(
            VerseRef(
                chapter=int(item["chapter_number"]),
                verse=int(item["verse_number"]),
                verse_order=int(item["verse_order"]),
            )
        )
    rows.sort(key=lambda v: v.verse_order)
    return tuple(rows)


@lru_cache(maxsize=1)
def ref_to_verse() -> dict[str, VerseRef]:
    return {_normalize_ref_key(v.chapter, v.verse): v for v in load_corpus()}


@lru_cache(maxsize=1)
def order_to_verse() -> dict[int, VerseRef]:
    return {v.verse_order: v for v in load_corpus()}


@lru_cache(maxsize=1)
def order_to_index() -> dict[int, int]:
    return {v.verse_order: i for i, v in enumerate(load_corpus())}


def verse_by_order(verse_order: int) -> VerseRef | None:
    return order_to_verse().get(verse_order)


@lru_cache(maxsize=1)
def ref_to_verse_text() -> dict[str, str]:
    raw = json.loads(VERSE_JSON_PATH.read_text(encoding="utf-8"))
    out: dict[str, str] = {}
    for item in raw:
        key = _normalize_ref_key(int(item["chapter_number"]), int(item["verse_number"]))
        out[key] = str(item.get("text") or "")
    return out


def verse_text_for_ref(ref: str) -> str | None:
    key = ref.strip()
    if not key:
        return None
    return ref_to_verse_text().get(key)


def show_window_verse_orders(
    anchor_verse_order: int,
    max_chapter: int,
    *,
    limit: int = 5,
) -> list[int]:
    corpus = load_corpus()
    start_idx = order_to_index().get(anchor_verse_order, -1)
    if start_idx < 0:
        return []

    out: list[int] = []
    for i in range(start_idx, len(corpus)):
        if len(out) >= limit:
            break
        v = corpus[i]
        if v.chapter > max_chapter:
            break
        out.append(v.verse_order)
    return out