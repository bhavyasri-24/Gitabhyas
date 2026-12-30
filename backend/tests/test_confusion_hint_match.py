from app.services.confusion_hint_match import (
    confusion_row_ready_at_anchor,
    resolve_ref_for_phrase,
    resolve_refs_for_confusing_line,
)
from app.services import gita_corpus_service, confusion_show_service


def test_resolve_13_23_snaps_to_13_24_for_sarvatha_phrase() -> None:
    phrase = "सर्वथा वर्तमानोऽपि"
    assert resolve_ref_for_phrase("13.23", phrase, max_chapter=18) == "13.24"


def test_resolve_prefers_forward_before_backward() -> None:
    phrase = "य एवं वेत्ति"
    assert resolve_ref_for_phrase("13.23", phrase, max_chapter=18) == "13.24"


def test_3_40_ready_when_gate_is_member_of_pair() -> None:
    o40 = gita_corpus_service.ref_to_verse()["3.40"].verse_order
    o42 = gita_corpus_service.ref_to_verse()["3.42"].verse_order
    hint = "इन्द्रियाणि मनो बुद्धिः / इन्द्रियाणि पराण्याहुः"
    refs = resolve_refs_for_confusing_line(hint, ["3.40", "3.42"], max_chapter=18)
    assert refs == ["3.40", "3.42"]
    assert confusion_row_ready_at_anchor(
        hint=hint,
        refs=refs,
        verse_orders=[o40, o42],
        curator_verse_orders=[o40, o42],
        gate_verse_order=o40,
    )
    assert not confusion_row_ready_at_anchor(
        hint=hint,
        refs=refs,
        verse_orders=[o40, o42],
        curator_verse_orders=[o40, o42],
        gate_verse_order=o40 - 1,
    )


def test_13_24_show_includes_c66_with_resolved_shloka() -> None:
    o23 = gita_corpus_service.ref_to_verse()["13.23"].verse_order
    payload = confusion_show_service.build_show_for_anchor(o23, 18)
    c66 = [g for g in payload["confusion_groups"] if g["group_id"] == "c66"]
    assert len(c66) == 1
    ch_verses = {
        (gita_corpus_service.verse_by_order(o).chapter, gita_corpus_service.verse_by_order(o).verse)
        for o in c66[0]["verse_orders"]
        if gita_corpus_service.verse_by_order(o) is not None
    }
    assert (6, 31) in ch_verses
    assert (13, 24) in ch_verses
    assert (13, 22) not in ch_verses
    assert (13, 23) not in ch_verses