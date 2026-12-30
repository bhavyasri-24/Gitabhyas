from app.services import gita_corpus_service, confusion_show_service
from app.services.confusion_anchor_map import anchor_entry
from app.services.confusion_show_blocks import block_dedupe_key, blocks_for_anchor_entry


def test_1_24_emits_separate_c2_and_c3_blocks() -> None:
    entry = anchor_entry(1, 24)
    assert entry is not None
    blocks = blocks_for_anchor_entry(
        entry,
        window_set=set(),
        max_chapter=18,
        gate_verse_order=10_000,
    )
    ids = {str(b["group_id"]) for b in blocks}
    assert "c2" in ids
    assert any(gid.startswith("c3") for gid in ids)
    assert not any("+" in gid for gid in ids)


def test_multi_group_anchor_shares_focus_verse_order() -> None:
    entry = anchor_entry(1, 24)
    assert entry is not None
    blocks = blocks_for_anchor_entry(
        entry,
        window_set=set(),
        max_chapter=18,
        gate_verse_order=10_000,
    )
    assert len(blocks) >= 2
    focuses = {b.get("focus_verse_order") for b in blocks}
    assert len(focuses) == 1
    assert entry["anchorVerseOrder"] in focuses


def test_c0_one_panel_with_slash_hint() -> None:
    entry = anchor_entry(1, 1)
    assert entry is not None
    blocks = blocks_for_anchor_entry(
        entry,
        window_set=set(),
        max_chapter=18,
        gate_verse_order=10_000,
    )
    assert len(blocks) == 1
    assert blocks[0]["group_id"] == "c0"
    assert " / " in str(blocks[0]["hint"])


def test_3_40_window_includes_3_42_so_c40_on_show() -> None:
    o40 = gita_corpus_service.ref_to_verse()["3.40"].verse_order
    payload = confusion_show_service.build_show_for_anchor(o40, 18)
    c40 = [g for g in payload["confusion_groups"] if g["group_id"] == "c40"]
    assert len(c40) == 1


def test_3_42_shows_c40_one_panel() -> None:
    o42 = gita_corpus_service.ref_to_verse()["3.42"].verse_order
    payload = confusion_show_service.build_show_for_anchor(o42, 18)
    c40 = [g for g in payload["confusion_groups"] if g["group_id"] == "c40"]
    assert len(c40) == 1
    orders = set(c40[0]["verse_orders"])
    assert gita_corpus_service.ref_to_verse()["3.40"].verse_order in orders
    assert gita_corpus_service.ref_to_verse()["3.42"].verse_order in orders

    keys = {block_dedupe_key(g) for g in payload["confusion_groups"]}
    assert len(keys) == len(payload["confusion_groups"])