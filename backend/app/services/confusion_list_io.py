"""Parse confusion markdown and load structured confusion-groups.json."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path

_GROUP_LINE = re.compile(r"^\*\s+\*\*([^*]+)\*\*")
_GROUP_HINT = re.compile(r"^\*\s+\*\*([^*]+)\*\*\s*—\s*(.*)$")
_REF = re.compile(r"^(\d+)\s*\.\s*(\d+)$")
_SCHEMA_VERSION = 1
_SCHEMA_VERSION_DEVANAGARI = 2


@dataclass(frozen=True)
class ParsedConfusionGroup:
    id: str
    refs: tuple[str, ...]
    hint: str | None = None


def normalize_ref(raw: str) -> str | None:
    m = _REF.match(raw.strip())
    if not m:
        return None
    return f"{int(m.group(1))}.{int(m.group(2))}"


def parse_confusion_markdown(markdown: str) -> tuple[ParsedConfusionGroup, ...]:
    groups: list[ParsedConfusionGroup] = []
    idx = 0
    for line in markdown.splitlines():
        hint_match = _GROUP_HINT.match(line)
        refs_raw = hint_match.group(1) if hint_match else None
        if refs_raw is None:
            base = _GROUP_LINE.match(line)
            if not base:
                continue
            refs_raw = base.group(1)
            hint: str | None = None
        else:
            hint = (hint_match.group(2) or "").strip() or None

        refs = [normalize_ref(part) for part in refs_raw.split(",")]
        clean = tuple(r for r in refs if r is not None)
        if len(clean) < 2:
            continue
        groups.append(ParsedConfusionGroup(id=f"c{idx}", refs=clean, hint=hint))
        idx += 1
    return tuple(groups)


def read_confusion_markdown(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def build_groups_payload(
    markdown: str,
    *,
    source_file: str,
    generated_at: str,
) -> dict:
    groups = parse_confusion_markdown(markdown)
    ref_to_group: dict[str, str] = {}
    for group in groups:
        for ref in group.refs:
            ref_to_group[ref] = group.id

    return {
        "schemaVersion": _SCHEMA_VERSION,
        "source": source_file,
        "generatedAt": generated_at,
        "groupCount": len(groups),
        "refCount": len(ref_to_group),
        "groups": [
            {
                "id": g.id,
                "refs": list(g.refs),
                **({"hint": g.hint} if g.hint else {}),
            }
            for g in groups
        ],
        "refToGroupId": ref_to_group,
    }


def load_groups_payload(path: Path) -> dict:
    data = json.loads(path.read_text(encoding="utf-8"))
    version = data.get("schemaVersion")
    if version not in (_SCHEMA_VERSION, _SCHEMA_VERSION_DEVANAGARI):
        raise ValueError(f"Unsupported confusion-groups schema: {version}")
    return data