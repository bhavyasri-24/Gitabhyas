import re
from pathlib import Path

t = Path("tools/verse_telugu/maps/indicpdf_main.js").read_text(encoding="utf-8", errors="replace")
urls = sorted(set(re.findall(r"https?://[^\s\"'\\]+", t)))
for u in urls:
    low = u.lower()
    if any(k in low for k in ("api", "convert", "upload", "legacy", "indic", "worker")):
        print("URL", u)

for m in re.findall(r"[\"'](/[^\"']{2,120})[\"']", t):
    low = m.lower()
    if any(k in low for k in ("upload", "convert", "legacy", "anu", "pdf", "api", "job")):
        print("PATH", m)
