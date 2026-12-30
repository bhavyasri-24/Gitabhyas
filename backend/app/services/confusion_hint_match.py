"""Check curator confusing phrases against verse text before Show panels."""

from __future__ import annotations

import re

from app.services import gita_corpus_service

_HINT_PART_SPLIT = re.compile(r"\s*/\s*")
_ELLIPSIS = re.compile(r"\.{2,}|…")
_NON_DEV = re.compile(r"[^\u0900-\u097F]")


def hint_phrase_parts(hint: str) -> list[str]:
    trimmed = hint.strip()
    if not trimmed:
        return []
    parts = [p.strip() for p in _HINT_PART_SPLIT.split(trimmed) if p.strip()]
    return parts if parts else [trimmed]


def _devanagari_loose(text: str) -> str:
    """Letters only; drop nukta/virama so बुद्धिः matches बुद्धिर."""
    core = _NON_DEV.sub("", text)
    return core.replace("\u093C", "")


def _search_needle(fragment: str) -> str:
    frag = fragment.strip()
    frag = _ELLIPSIS.split(frag, maxsplit=1)[0].strip()
    frag = frag.replace("*", "")
    return _devanagari_loose(frag)


def _word_stems(fragment: str) -> list[str]:
    words: list[str] = []
    for raw in re.split(r"\s+", fragment.strip()):
        w = _devanagari_loose(raw.replace("*", "")).rstrip("\u0901\u0902\u0903")
        if w:
            words.append(w)
    return words


def phrase_in_verse_text(fragment: str, verse_text: str) -> bool:
    hay = _devanagari_loose(verse_text)
    needle = _search_needle(fragment)
    if len(needle) >= 3 and needle in hay:
        return True
    words = _word_stems(fragment)
    if not words:
        return True
    return all(len(w) >= 2 and w in hay for w in words)


def confusing_line_in_refs(hint: str, refs: list[str]) -> bool:
    parts = hint_phrase_parts(hint)
    if not parts or len(refs) < 2:
        return False
    texts: list[str] = []
    for ref in refs:
        raw = gita_corpus_service.verse_text_for_ref(ref)
        if not raw:
            return False
        texts.append(raw)

    if len(parts) == len(refs):
        return all(
            phrase_in_verse_text(part, text) for part, text in zip(parts, texts, strict=False)
        )

    if len(parts) == 1:
        return all(phrase_in_verse_text(parts[0], text) for text in texts)

    combined = "\n".join(texts)
    return all(phrase_in_verse_text(part, combined) for part in parts)


def resolve_ref_for_phrase(
    curator_ref: str,
    phrase: str,
    *,
    max_chapter: int = 18,
) -> str:
    """Snap curator ref to the nearby śloka that actually contains the phrase (+1 before −1)."""
    ref = curator_ref.strip()
    if phrase_in_verse_text(phrase, gita_corpus_service.verse_text_for_ref(ref) or ""):
        return ref
    try:
        chapter = int(ref.split(".", 1)[0])
        verse = int(ref.split(".", 1)[1])
    except (IndexError, ValueError):
        return ref
    by_ref = gita_corpus_service.ref_to_verse()
    for delta in (1, -1, 2, -2, 3, -3):
        candidate = f"{chapter}.{verse + delta}"
        if candidate == ref or verse + delta < 1:
            continue
        row = by_ref.get(candidate)
        if row is None or row.chapter > max_chapter:
            continue
        text = gita_corpus_service.verse_text_for_ref(candidate) or ""
        if phrase_in_verse_text(phrase, text):
            return candidate
    return ref


def resolve_refs_for_confusing_line(
    hint: str,
    refs: list[str],
    *,
    max_chapter: int = 18,
) -> list[str]:
    """Map each listed ref to the corpus śloka that contains its confusing phrase."""
    parts = hint_phrase_parts(hint)
    clean = [str(r).strip() for r in refs if str(r).strip()]
    if len(clean) < 2:
        return clean
    if len(parts) == len(clean):
        return [
            resolve_ref_for_phrase(ref, part, max_chapter=max_chapter)
            for ref, part in zip(clean, parts, strict=False)
        ]
    phrase = parts[0] if parts else hint
    return [resolve_ref_for_phrase(ref, phrase, max_chapter=max_chapter) for ref in clean]


def confusion_row_ready_at_anchor(
    *,
    hint: str,
    refs: list[str],
    verse_orders: list[int],
    curator_verse_orders: list[int],
    gate_verse_order: int,
) -> bool:
    """Show when this window śloka is in the curator pair, or all pair members are not ahead of it."""
    _ = (hint, refs, verse_orders)
    if len(curator_verse_orders) < 2:
        return False
    if gate_verse_order in curator_verse_orders:
        return True
    return max(curator_verse_orders) <= gate_verse_order