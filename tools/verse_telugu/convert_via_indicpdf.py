"""Convert BG-Telugu.pdf (Priyaanka) → Unicode via IndicPDF free legacy API.

Free limit without account: 5 pages per file. We split the PDF and poll /download/{job_id}.
"""
from __future__ import annotations

import json
import re
import time
import urllib.error
import urllib.request
from pathlib import Path
from zipfile import ZipFile

import pymupdf

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "data" / "BG-Telugu.pdf"
OUT_DIR = ROOT / "data" / "bg_telugu_unicode_chunks"
BASE = "https://www.indicpdf.in"
PAGES_PER_CHUNK = 5
# TOC: chapter 1 ~ page 11; chapter 5 ends before chapter 6 (~page 42)
START_PAGE_1BASED = 11
END_PAGE_1BASED = 41


def post_files(url: str, file_path: Path, extra: dict[str, str] | None = None) -> tuple[int, bytes]:
    boundary = "----GitabhyasBoundAnu"
    parts: list[bytes] = []
    for name, value in (extra or {}).items():
        parts.append(f"--{boundary}\r\n".encode())
        parts.append(f'Content-Disposition: form-data; name="{name}"\r\n\r\n'.encode())
        parts.append(f"{value}\r\n".encode())
    data = file_path.read_bytes()
    parts.append(f"--{boundary}\r\n".encode())
    parts.append(
        f'Content-Disposition: form-data; name="files"; filename="{file_path.name}"\r\n'.encode()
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
            "Accept": "application/json, */*",
            "Origin": BASE,
            "Referer": f"{BASE}/anu-telugu-to-unicode",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=300) as resp:
            return resp.status, resp.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()


def make_chunk(doc: pymupdf.Document, start0: int, end0: int, dest: Path) -> None:
    out = pymupdf.open()
    out.insert_pdf(doc, from_page=start0, to_page=end0)
    out.save(dest)
    out.close()


def download_job(job_id: str, timeout_s: int = 180) -> bytes:
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        req = urllib.request.Request(
            f"{BASE}/download/{job_id}",
            headers={"User-Agent": "Gitabhyas-converter/0.1", "Accept": "*/*"},
        )
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                return resp.read()
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", "replace")
            if e.code == 400 and ("STARTED" in body or "queued" in body.lower() or "PENDING" in body):
                time.sleep(3)
                continue
            raise RuntimeError(f"download {job_id}: {e.code} {body}") from e
    raise TimeoutError(job_id)


def convert_chunk(pdf_path: Path) -> bytes:
    status, body = post_files(
        f"{BASE}/upload",
        pdf_path,
        extra={"script": "telugu"},
    )
    if status != 200:
        raise RuntimeError(f"upload {status}: {body[:300]!r}")
    meta = json.loads(body.decode("utf-8"))
    jobs = meta.get("jobs") or []
    if not jobs:
        raise RuntimeError(f"no jobs in response: {meta}")
    job_id = jobs[0]["job_id"]
    print(f"  job {job_id} status={jobs[0].get('status')}")
    return download_job(job_id)


def docx_to_text(docx_bytes: bytes) -> str:
    from io import BytesIO

    with ZipFile(BytesIO(docx_bytes)) as z:
        xml = z.read("word/document.xml").decode("utf-8")
    text = re.sub(r"</w:p>", "\n", xml)
    text = re.sub(r"<[^>]+>", "", text)
    text = (
        text.replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", '"')
    )
    return text


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    doc = pymupdf.open(SRC)
    start0 = START_PAGE_1BASED - 1
    end0 = min(END_PAGE_1BASED - 1, doc.page_count - 1)
    print(f"source pages={doc.page_count}; converting {START_PAGE_1BASED}-{end0+1}")

    merged: list[str] = []
    chunk_idx = 0
    for s in range(start0, end0 + 1, PAGES_PER_CHUNK):
        e = min(s + PAGES_PER_CHUNK - 1, end0)
        chunk_idx += 1
        chunk_pdf = OUT_DIR / f"chunk_{chunk_idx:02d}_p{s+1:03d}-{e+1:03d}.pdf"
        docx_path = OUT_DIR / f"chunk_{chunk_idx:02d}_unicode.docx"
        txt_path = OUT_DIR / f"chunk_{chunk_idx:02d}_unicode.txt"

        if docx_path.exists() and txt_path.exists():
            print(f"skip existing chunk {chunk_idx}")
            merged.append(txt_path.read_text(encoding="utf-8"))
            continue

        make_chunk(doc, s, e, chunk_pdf)
        print(f"chunk {chunk_idx}: pages {s+1}-{e+1}")
        try:
            docx_bytes = convert_chunk(chunk_pdf)
        except Exception as exc:
            print("FAILED", exc)
            time.sleep(5)
            continue

        docx_path.write_bytes(docx_bytes)
        text = docx_to_text(docx_bytes)
        txt_path.write_text(text, encoding="utf-8")
        telugu_n = sum(1 for c in text if "\u0c00" <= c <= "\u0c7f")
        print(f"  saved {docx_path.name} + txt ({telugu_n} Telugu chars)")
        merged.append(text)
        time.sleep(2)

    doc.close()
    combined = OUT_DIR / "bg_telugu_ch1-5_unicode.txt"
    combined.write_text("\n\n".join(merged), encoding="utf-8")
    # Also copy to a stable data path for the next align step
    stable = ROOT / "data" / "bg_telugu_ch1-5_unicode.txt"
    stable.write_text(combined.read_text(encoding="utf-8"), encoding="utf-8")
    print("combined ->", combined)
    print("stable   ->", stable)


if __name__ == "__main__":
    main()
