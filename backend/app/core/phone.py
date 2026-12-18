import re

_PHONE_RE = re.compile(r"^\+[1-9]\d{7,14}$")


def normalize_phone(raw: str) -> str:
    """Normalize to E.164. Accepts 10-digit India numbers with optional +91."""
    s = raw.strip().replace(" ", "").replace("-", "")
    if s.startswith("00"):
        s = "+" + s[2:]
    if re.fullmatch(r"\d{10}", s):
        s = "+91" + s
    if not s.startswith("+") and s.isdigit() and len(s) >= 10:
        s = "+" + s
    if not _PHONE_RE.fullmatch(s):
        raise ValueError("Invalid phone number. Use E.164 (e.g. +919876543210).")
    return s


def phone_digits_key(e164: str) -> str:
    """Redis key segment without +."""
    return e164.lstrip("+")