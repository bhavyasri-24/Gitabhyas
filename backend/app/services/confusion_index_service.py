from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache

from app.gita_paths import CONFUSION_GROUPS_JSON_PATH
from app.services import gita_corpus_service
from app.services.confusion_list_io import load_groups_payload


@dataclass(frozen=True)
class ConfusionGroup:
    id: str
    refs: tuple[str, ...]


@lru_cache(maxsize=1)
def _cached_payload() -> dict:
    return load_groups_payload(CONFUSION_GROUPS_JSON_PATH)


@lru_cache(maxsize=1)
def load_groups() -> tuple[ConfusionGroup, ...]:
    payload = _cached_payload()
    return tuple(
        ConfusionGroup(id=g["id"], refs=tuple(g["refs"])) for g in payload["groups"]
    )


@lru_cache(maxsize=1)
def ref_to_group_id() -> dict[str, str]:
    """Primary group per ref (last group in file wins). Prefer groups_for_chapter_verse."""
    return dict(_cached_payload()["refToGroupId"])


@lru_cache(maxsize=1)
def ref_to_all_group_ids() -> dict[str, tuple[str, ...]]:
    acc: dict[str, list[str]] = {}
    for group in load_groups():
        for ref in group.refs:
            acc.setdefault(ref, []).append(group.id)
    return {ref: tuple(ids) for ref, ids in acc.items()}


@lru_cache(maxsize=1)
def _groups_by_id() -> dict[str, ConfusionGroup]:
    return {g.id: g for g in load_groups()}


def groups_for_chapter_verse(chapter: int, verse: int) -> tuple[ConfusionGroup, ...]:
    """All similarity groups containing this śloka (a ref may appear in more than one)."""
    key = f"{chapter}.{verse}"
    by_id = _groups_by_id()
    return tuple(
        by_id[gid] for gid in ref_to_all_group_ids().get(key, ()) if gid in by_id
    )


def is_confusion_ref(chapter: int, verse: int) -> bool:
    return len(groups_for_chapter_verse(chapter, verse)) > 0


def group_for_chapter_verse(chapter: int, verse: int) -> ConfusionGroup | None:
    groups = groups_for_chapter_verse(chapter, verse)
    return groups[0] if groups else None


def _sort_refs_by_corpus_order(refs: list[str]) -> tuple[str, ...]:
    by_ref = gita_corpus_service.ref_to_verse()
    keyed = [(by_ref[r].verse_order if r in by_ref else 10**9, r) for r in refs]
    keyed.sort(key=lambda item: item[0])
    return tuple(ref for _, ref in keyed)


def merge_groups_by_shared_refs(
    groups: tuple[ConfusionGroup, ...],
) -> tuple[ConfusionGroup, ...]:
    """Union groups that share any śloka ref (same connected component)."""
    if not groups:
        return ()
    if len(groups) == 1:
        return groups

    by_id = {g.id: g for g in groups}
    parent = {g.id: g.id for g in groups}

    def find(group_id: str) -> str:
        while parent[group_id] != group_id:
            parent[group_id] = parent[parent[group_id]]
            group_id = parent[group_id]
        return group_id

    def merge(a: str, b: str) -> None:
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[rb] = ra

    group_list = list(groups)
    for i in range(len(group_list)):
        refs_i = set(group_list[i].refs)
        for j in range(i + 1, len(group_list)):
            if refs_i & set(group_list[j].refs):
                merge(group_list[i].id, group_list[j].id)

    clusters: dict[str, list[str]] = {}
    for g in groups:
        root = find(g.id)
        clusters.setdefault(root, []).append(g.id)

    merged: list[ConfusionGroup] = []
    for _root, member_ids in clusters.items():
        member_ids_sorted = sorted(set(member_ids))
        ref_seen: set[str] = set()
        refs_acc: list[str] = []
        for gid in member_ids_sorted:
            for ref in by_id[gid].refs:
                if ref in ref_seen:
                    continue
                ref_seen.add(ref)
                refs_acc.append(ref)
        clean = _sort_refs_by_corpus_order(refs_acc)
        if len(clean) < 2:
            continue
        synthetic_id = "+".join(member_ids_sorted)
        merged.append(ConfusionGroup(id=synthetic_id, refs=clean))

    by_ref = gita_corpus_service.ref_to_verse()

    def _cluster_start(g: ConfusionGroup) -> int:
        if not g.refs:
            return 10**9
        row = by_ref.get(g.refs[0])
        return row.verse_order if row is not None else 10**9

    merged.sort(key=_cluster_start)
    return tuple(merged)


def union_group_for_chapter_verse(
    chapter: int,
    verse: int,
) -> ConfusionGroup | None:
    """Single merged group for all list rows touching this śloka."""
    raw = groups_for_chapter_verse(chapter, verse)
    merged = merge_groups_by_shared_refs(raw)
    return merged[0] if merged else None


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