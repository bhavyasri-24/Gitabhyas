"""Try IndicPDF legacy conversion API with a small Priyaanka PDF sample."""
from __future__ import annotations

import json
import sys
from pathlib import Path

import urllib.request

ROOT = Path(__file__).resolve().parents[2]
SAMPLE = ROOT / "data" / "_bg_ch1_sample10.pdf"
BASE = "https://www.indicpdf.in"

CANDIDATES = [
    ("/api/process", "telugu"),
    ("/legacy/convert", "telugu"),
    ("/convert", "telugu"),
    ("/upload", None),
    ("/batch/upload", None),
    ("/batch/upload/unified", "telugu"),
]


def post_multipart(url: str, fields: dict[str, str], file_field: str, file_path: Path) -> tuple[int, bytes]:
    boundary = "----GitabhyasBound7f3a"
    parts: list[bytes] = []
    for name, value in fields.items():
        parts.append(f"--{boundary}\r\n".encode())
        parts.append(f'Content-Disposition: form-data; name="{name}"\r\n\r\n'.encode())
        parts.append(f"{value}\r\n".encode())
    data = file_path.read_bytes()
    parts.append(f"--{boundary}\r\n".encode())
    parts.append(
        f'Content-Disposition: form-data; name="{file_field}"; filename="{file_path.name}"\r\n'.encode()
    )
    parts.append(b"Content-Type: application/pdf\r\n\r\n")
    parts.append(data)
    parts.append(b"\r\n")
    parts.append(f"--{boundary}--\r\n".encode())
    body = b"".join(parts)
    req = urllib.request.Request(
        url,
        data=body,
        method="POST",
        headers={
            "Content-Type": f"multipart/form-data; boundary={boundary}",
            "User-Agent": "Gitabhyas-converter/0.1",
            "Accept": "*/*",
            "Origin": BASE,
            "Referer": f"{BASE}/anu-telugu-to-unicode",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=120) as resp:
            return resp.status, resp.read()
    except urllib.error.HTTPError as e:  # type: ignore[attr-defined]
        return e.code, e.read()


def main() -> int:
    if not SAMPLE.exists():
        print("missing sample", SAMPLE)
        return 1
    print("sample bytes", SAMPLE.stat().st_size)
    for path, script in CANDIDATES:
        fields = {"script": script} if script else {}
        for file_field in ("file", "files", "pdf", "document"):
            url = BASE + path
            status, body = post_multipart(url, fields, file_field, SAMPLE)
            preview = body[:300].decode("utf-8", "replace")
            print(f"{path} field={file_field} script={script} -> {status} {preview!r}")
            if status == 200 and body:
                out = ROOT / "data" / "_bg_indicpdf_result.bin"
                out.write_bytes(body)
                print("saved", out)
                return 0
    return 2


if __name__ == "__main__":
    sys.exit(main())
