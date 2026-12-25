import os
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent
BACKEND_ROOT = APP_DIR.parent
REPO_ROOT = BACKEND_ROOT.parent

SHOW_WINDOW_SIZE = 5


def _resolve_data_dir() -> Path:
    override = (os.environ.get("GITA_DATA_DIR") or "").strip()
    if override:
        return Path(override)
    repo_data = REPO_ROOT / "data"
    if repo_data.is_dir():
        return repo_data
    packaged = BACKEND_ROOT / "gita_data"
    return packaged


DATA_DIR = _resolve_data_dir()
VERSE_JSON_PATH = DATA_DIR / "verse.json"
CONFUSION_LIST_MD_PATH = DATA_DIR / "bg-confusing-shlokas-list.md"

# Curated confusion groups: backend-only (never frontend/public or repo data/ verse bundle).
PACKAGED_GITA_DATA = BACKEND_ROOT / "gita_data"
CONFUSION_GROUPS_JSON_PATH = PACKAGED_GITA_DATA / "confusion-groups.json"
CONFUSION_ANCHOR_MAP_JSON_PATH = PACKAGED_GITA_DATA / "confusion-anchor-map.json"