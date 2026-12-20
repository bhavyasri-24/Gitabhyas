import pytest

from app.core.phone import normalize_phone, phone_digits_key


def test_normalize_india_10_digit() -> None:
    assert normalize_phone("9876543210") == "+919876543210"


def test_normalize_e164() -> None:
    assert normalize_phone("+919876543210") == "+919876543210"


def test_phone_digits_key() -> None:
    assert phone_digits_key("+919876543210") == "919876543210"


def test_invalid_phone() -> None:
    with pytest.raises(ValueError):
        normalize_phone("abc")