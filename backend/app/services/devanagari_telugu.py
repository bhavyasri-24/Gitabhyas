"""Devanagari → Telugu (Unicode offset), matching frontend `toTelugu.ts`."""

from __future__ import annotations

DEV_START = 0x0900
DEV_END = 0x097F
OFFSET = 0x0C00 - 0x0900

_SPECIAL: dict[str, str] = {
    "\u0901": "\u0C01",
    "\u0902": "\u0C02",
    "\u0903": "\u0C03",
    "\u093C": "",
    "\u094D": "\u0C4D",
    "\u0964": "\u0964",
    "\u0965": "\u0965",
}


def devanagari_to_telugu(text: str) -> str:
    out: list[str] = []
    for ch in text:
        if ch in _SPECIAL:
            out.append(_SPECIAL[ch])
            continue
        code = ord(ch)
        if DEV_START <= code <= DEV_END:
            mapped = code + OFFSET
            if 0x0C00 <= mapped <= 0x0C7F:
                out.append(chr(mapped))
                continue
        out.append(ch)
    return "".join(out)