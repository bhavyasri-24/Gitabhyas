from app.services import confusion_index_service, confusion_show_service, gita_corpus_service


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