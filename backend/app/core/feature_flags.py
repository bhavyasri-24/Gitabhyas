"""Named product flags and bit positions. Access = global bitset OR users.metadata bitset."""

from __future__ import annotations

from dataclasses import dataclass

METADATA_BITSET_KEY = "feature_flag_bitset"


@dataclass(frozen=True)
class FlagDef:
    name: str
    bit: int
    description: str = ""


FLAG_TRIAL = "trial"

FLAGS: tuple[FlagDef, ...] = (
    FlagDef(FLAG_TRIAL, 0, "Self-serve Start trial (app + POST /api/trial/start)"),
)

FLAGS_BY_NAME: dict[str, FlagDef] = {f.name: f for f in FLAGS}

MAX_BIT = 62


def bit_on(bitset: int, bit: int) -> bool:
    return bool(int(bitset) & (1 << bit))


def set_bit(bitset: int, bit: int, enabled: bool) -> int:
    mask = 1 << bit
    if enabled:
        return int(bitset) | mask
    return int(bitset) & ~mask


def decode(bitset: int) -> dict[str, bool]:
    return {f.name: bit_on(bitset, f.bit) for f in FLAGS}


def decode_named(bitset: int) -> list[dict[str, object]]:
    return [
        {
            "name": f.name,
            "bit": f.bit,
            "enabled": bit_on(bitset, f.bit),
            "description": f.description,
        }
        for f in FLAGS
    ]


def apply_flag_map(bitset: int, flags: dict[str, bool]) -> int:
    next_bits = int(bitset)
    for name, enabled in flags.items():
        flag = FLAGS_BY_NAME.get(name)
        if flag is None:
            raise KeyError(name)
        next_bits = set_bit(next_bits, flag.bit, enabled)
    return next_bits
