from app.services.confusion_hints import hint_text_for_group_id


def test_hint_for_single_source_group() -> None:
    text = hint_text_for_group_id("c0")
    assert text is not None
    assert "pāṇḍavā" in text.lower() or "māmakāḥ" in text


def test_hint_for_merged_id_joins_parts() -> None:
    text = hint_text_for_group_id("c0+c1")
    assert text is not None
    assert "·" in text


def test_missing_hint_returns_none() -> None:
    assert hint_text_for_group_id("c97") is None