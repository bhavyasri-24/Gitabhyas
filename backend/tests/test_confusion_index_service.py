import pytest

from app.gita_paths import CONFUSION_LIST_MD_PATH
from app.services import confusion_index_service, confusion_show_service, gita_corpus_service
from app.services.confusion_list_io import build_groups_payload, read_confusion_markdown
from app.services.confusion_show_service import AnchorChapterBeyondAccessError


def test_json_matches_markdown_groups() -> None:
    from_md = build_groups_payload(
        read_confusion_markdown(CONFUSION_LIST_MD_PATH),
        source_file="bg-confusing-shlokas-list.md",
        generated_at="",
    )
    loaded = confusion_index_service.load_groups()
    assert len(loaded) == from_md["groupCount"]
    assert len(confusion_index_service.ref_to_group_id()) == from_md["refCount"]


def test_loads_multi_ref_groups() -> None:
    groups = confusion_index_service.load_groups()
    assert len(groups) >= 150
    first = groups[0]
    assert first.refs == ("1.1", "1.14")


def test_all_confusion_verse_orders_includes_1_1_and_1_14() -> None:
    orders = confusion_index_service.all_confusion_verse_orders()
    v1 = gita_corpus_service.ref_to_verse()["1.1"].verse_order
    v14 = gita_corpus_service.ref_to_verse()["1.14"].verse_order
    assert v1 in orders
    assert v14 in orders


def test_show_for_1_1_includes_confusion_group() -> None:
    anchor = gita_corpus_service.ref_to_verse()["1.1"].verse_order
    payload = confusion_show_service.build_show_for_anchor(anchor, max_chapter=5)
    assert payload["show_confusion_panel"] is True
    group = payload["confusion_group_verse_orders"]
    assert len(group) == 2
    assert anchor in payload["confusion_in_window_orders"]
    assert len(payload["confusion_groups"]) == 1


def test_2_26_belongs_to_two_groups() -> None:
    groups = confusion_index_service.groups_for_chapter_verse(2, 26)
    ids = {g.id for g in groups}
    assert "c12" in ids
    assert "c13" in ids


def test_anchor_map_18_23_unions_both_groups() -> None:
    from app.services import confusion_anchor_map

    entry = confusion_anchor_map.anchor_entry(18, 23)
    assert entry is not None
    assert set(entry["relatedRefs"]) == {"3.8", "18.25"}
    assert set(entry["showRefs"]) == {"3.8", "18.23", "18.25"}
    assert confusion_anchor_map.anchor_entry(2, 24) is None


def test_window_has_confusion_anchor_lookup() -> None:
    from app.services import confusion_anchor_map

    o25 = gita_corpus_service.ref_to_verse()["2.25"].verse_order
    o24 = gita_corpus_service.ref_to_verse()["2.24"].verse_order
    window = [o24, o25, o25 + 1, o25 + 2, o25 + 3]
    assert confusion_anchor_map.window_has_confusion_anchor(window) is True
    marked = confusion_anchor_map.confusion_anchor_orders_in_window(window)
    assert o25 in marked
    assert o24 not in marked


def test_show_for_2_25_window_marks_list_verses() -> None:
    anchor = gita_corpus_service.ref_to_verse()["2.25"].verse_order
    payload = confusion_show_service.build_show_for_anchor(anchor, max_chapter=18)
    assert gita_corpus_service.ref_to_verse()["2.25"].verse_order in payload[
        "confusion_in_window_orders"
    ]
    assert gita_corpus_service.ref_to_verse()["2.26"].verse_order in payload[
        "confusion_in_window_orders"
    ]
    assert gita_corpus_service.ref_to_verse()["2.24"].verse_order not in payload[
        "confusion_in_window_orders"
    ]
    groups = payload["confusion_groups"]
    assert len(groups) >= 1
    group_ids = {g["group_id"] for g in groups}
    assert "c12" in group_ids
    assert "c12+c13" in group_ids
    v33 = gita_corpus_service.ref_to_verse()["2.33"].verse_order
    assert any(v33 in g["verse_orders"] for g in groups)


def test_merge_shared_ref_groups_c12_c13() -> None:
    merged = confusion_index_service.merge_groups_by_shared_refs(
        confusion_index_service.groups_for_chapter_verse(2, 26),
    )
    assert len(merged) == 1
    assert set(merged[0].refs) == {"2.25", "2.26", "2.27", "2.30", "2.33"}


def test_show_panel_when_only_window_sloka_on_map() -> None:
    anchor = gita_corpus_service.ref_to_verse()["2.36"].verse_order
    payload = confusion_show_service.build_show_for_anchor(anchor, max_chapter=18)
    assert payload["show_confusion_panel"] is True
    assert len(payload["confusion_groups"]) >= 1
    v38 = gita_corpus_service.ref_to_verse()["2.38"].verse_order
    assert v38 in payload["confusion_in_window_orders"]


def test_show_uses_anchor_map_blocks_for_2_57() -> None:
    anchor = gita_corpus_service.ref_to_verse()["2.57"].verse_order
    payload = confusion_show_service.build_show_for_anchor(anchor, max_chapter=18)
    groups = payload["confusion_groups"]
    assert len(groups) >= 1
    group_ids = [g["group_id"] for g in groups]
    assert len(group_ids) == len(set(group_ids))
    assert all(len(g["verse_orders"]) >= 2 for g in groups)
    assert all(len(g["in_window_orders"]) >= 1 for g in groups)


def test_show_rejects_anchor_chapter_above_max_chapter() -> None:
    anchor = gita_corpus_service.ref_to_verse()["18.1"].verse_order
    with pytest.raises(AnchorChapterBeyondAccessError):
        confusion_show_service.build_show_for_anchor(anchor, max_chapter=5)


def test_show_allows_anchor_at_max_chapter() -> None:
    anchor = gita_corpus_service.ref_to_verse()["5.1"].verse_order
    payload = confusion_show_service.build_show_for_anchor(anchor, max_chapter=5)
    assert len(payload["window_verse_orders"]) >= 1