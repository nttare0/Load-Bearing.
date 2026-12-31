#!/usr/bin/env python3
"""Attachment audit fixtures: generate them, then check them against a running app.

These are the crafted files behind the extraction audit (multi-font CID
garble, per-page font collisions, /Differences, predictor/LZW/RunLength
streams, object-stream page counts, real-ZIP DOCX, binary/image refusals).
Each one pins a behaviour of `/api/extract` that unit tests alone cannot
show against a real HTTP round trip.

Usage:
    python3 scripts/attachment_fixtures.py generate [OUTDIR]
        Write the fixture files (default: ./fixtures).

    python3 scripts/attachment_fixtures.py check [--base URL] [FIXTUREDIR]
        Generate into a temp dir (or use FIXTUREDIR), POST every fixture
        to BASE/api/extract (default http://localhost:3000), and compare
        status/text/pages/error against the expectations below. Exits
        non-zero on the first mismatch class (all failures are reported).

    python3 scripts/attachment_fixtures.py parity
        Run the Python DOCX reader (scripts/extract_docx.py) over the
        generated document parts and compare against the same expected
        text the app's TypeScript reader is checked against.

Standard library only. The LZW encoder follows the PDF rule with
EarlyChange=1 — widen the code when the next assignable code no longer
fits — validated against an independent decoder when this was written.
"""

import argparse
import io
import json
import random
import sys
import tempfile
import urllib.error
import urllib.request
import zipfile
import zlib
from pathlib import Path

# --------------------------------------------------------------------------
# Tiny PDF/DOCX builders
# --------------------------------------------------------------------------

CATALOG = "<< /Type /Catalog /Pages 2 0 R >>"
PAGES_1 = "<< /Type /Pages /Kids [3 0 R] /Count 1 >>"
PAGES_2 = "<< /Type /Pages /Kids [3 0 R 6 0 R] /Count 2 >>"
SIMPLE_FONT = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"


def make_pdf(path: Path, objects) -> None:
    out = [b"%PDF-1.4\n"]
    offsets = {}
    for num, body in sorted(objects):
        if isinstance(body, str):
            body = body.encode("latin1")
        offsets[num] = sum(len(x) for x in out)
        out.append(f"{num} 0 obj\n".encode() + body + b"\nendobj\n")
    start = sum(len(x) for x in out)
    n = max(offsets) + 1
    xref = [f"xref\n0 {n}\n0000000000 65535 f \n".encode()]
    for i in range(1, n):
        xref.append(f"{offsets.get(i, 0):010d} 00000 n \n".encode())
    xref.append(
        f"trailer\n<< /Size {n} /Root 1 0 R >>\nstartxref\n{start}\n%%EOF\n".encode()
    )
    path.write_bytes(b"".join(out + xref))


def stream(text: str, extra: str = "") -> bytes:
    b = text.encode("latin1")
    return f"<< /Length {len(b)} {extra} >>\nstream\n".encode() + b + b"\nendstream"


def fstream(text: str, extra: str = "") -> bytes:
    b = zlib.compress(text.encode("latin1"))
    return (
        f"<< /Length {len(b)} /Filter /FlateDecode {extra} >>\nstream\n".encode()
        + b
        + b"\nendstream"
    )


def cmap(body: str) -> bytes:
    return stream(
        "/CIDInit /ProcSet findresource begin\nbegincmap\n" + body + "\nendcmap\nend"
    )


def page(contents: int, fonts: str = "", contents_key: str = "Contents") -> str:
    resources = f" /Resources << /Font << {fonts} >> >>" if fonts else ""
    return (
        f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
        f"/{contents_key} {contents} 0 R{resources} >>"
    )


def cid_font(to_unicode_obj: int) -> str:
    return (
        "<< /Type /Font /Subtype /Type0 /BaseFont /FakeCID /Encoding /Identity-H "
        f"/ToUnicode {to_unicode_obj} 0 R >>"
    )


def lzw_encode(data: bytes) -> bytes:
    """PDF LZW, EarlyChange=1: widen when the next assignable code no longer fits."""
    table = {bytes([b]): b for b in range(256)}
    next_code = 258
    code_len = 9
    emitted = []

    def emit(code: int) -> None:
        emitted.append((code, code_len))

    emit(256)
    w = bytes([data[0]])
    for k in data[1:]:
        wk = w + bytes([k])
        if wk in table:
            w = wk
            continue
        emit(table[w])
        table[wk] = next_code
        next_code += 1
        if next_code > (1 << code_len) - 1 and code_len < 12:
            code_len += 1
        w = bytes([k])
    emit(table[w])
    emit(257)

    acc = 0
    acc_bits = 0
    out = bytearray()
    for code, length in emitted:
        acc = (acc << length) | code
        acc_bits += length
        while acc_bits >= 8:
            acc_bits -= 8
            out.append((acc >> acc_bits) & 0xFF)
        acc &= (1 << acc_bits) - 1
    if acc_bits:
        out.append((acc << (8 - acc_bits)) & 0xFF)
    return bytes(out)


def lzw_content() -> bytes:
    rng = random.Random(7)
    words = (
        "the quick brown fox jumps over lazy dog pack box five dozen liquor "
        "jugs vexingly daft zebras jump waxing glyphs cobalt fjord nymph quirky"
    ).split()
    lines = [
        "BT (Line %d: %s) Tj ET" % (i, " ".join(rng.choice(words) for _ in range(9)))
        for i in range(90)
    ]
    return "\n".join(lines).encode("latin1")


# --------------------------------------------------------------------------
# Fixture definitions: filename -> builder
# --------------------------------------------------------------------------


def build_fixtures(outdir: Path) -> None:
    outdir.mkdir(parents=True, exist_ok=True)

    # A real Word-shaped .docx: a ZIP package with a deflated document part.
    bio = io.BytesIO()
    with zipfile.ZipFile(bio, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr(
            "[Content_Types].xml",
            '<?xml version="1.0"?>'
            '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
            '<Default Extension="xml" ContentType="application/xml"/></Types>',
        )
        z.writestr(
            "word/document.xml",
            '<?xml version="1.0"?>'
            '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
            "<w:body>"
            "<w:p><w:r><w:t>Hello from a real docx</w:t></w:r>"
            "<w:r><w:tab/></w:r>"
            "<w:r><w:t>after tab &amp; entity &#169;</w:t></w:r></w:p>"
            "<w:p><w:r><w:t>Second paragraph</w:t></w:r></w:p>"
            "</w:body></w:document>",
        )
    (outdir / "real.docx").write_bytes(bio.getvalue())

    # Two pages defining /F2 as different CID fonts (code 1 = A, then X).
    make_pdf(
        outdir / "collision.pdf",
        [
            (1, CATALOG),
            (2, PAGES_2),
            (3, page(4, "/F2 7 0 R")),
            (4, fstream("BT /F2 24 Tf <0001> Tj ET")),
            (6, page(8, "/F2 9 0 R")),
            (7, cid_font(10)),
            (8, fstream("BT /F2 24 Tf <0001> Tj ET")),
            (9, cid_font(11)),
            (10, cmap("1 beginbfchar\n<0001> <0041>\nendbfchar")),
            (11, cmap("1 beginbfchar\n<0001> <0058>\nendbfchar")),
        ],
    )

    # FlateDecode with a PNG predictor (rows of 10, filter byte 0 = None).
    content = b"BT /F1 24 Tf (PredictorWorks) Tj ET"
    rows = b"".join(b"\x00" + content[i : i + 10] for i in range(0, len(content), 10))
    comp = zlib.compress(rows)
    predicted = (
        f"<< /Length {len(comp)} /Filter /FlateDecode "
        "/DecodeParms << /Predictor 12 /Columns 10 >> >>\nstream\n".encode()
        + comp
        + b"\nendstream"
    )
    make_pdf(
        outdir / "predictor.pdf",
        [(1, CATALOG), (2, PAGES_1), (3, page(4, "/F1 5 0 R")), (4, predicted), (5, SIMPLE_FONT)],
    )

    # A simple font whose /Differences remap code 65 to /uni0042 (B).
    make_pdf(
        outdir / "diff.pdf",
        [
            (1, CATALOG),
            (2, PAGES_1),
            (3, page(4, "/F1 5 0 R")),
            (4, stream("BT /F1 24 Tf (AB) Tj ET")),
            (
                5,
                "<< /Type /Font /Subtype /TrueType /BaseFont /Fake "
                "/Encoding << /Type /Encoding /Differences [65 /uni0042] >> >>",
            ),
        ],
    )

    # Balanced parentheses inside a literal string.
    make_pdf(
        outdir / "nested.pdf",
        [
            (1, CATALOG),
            (2, PAGES_1),
            (3, page(4, "/F1 5 0 R")),
            (4, stream("BT /F1 24 Tf (Hello (world) again) Tj ET")),
            (5, SIMPLE_FONT),
        ],
    )

    # Tj-shaped text inside a content-stream comment must not be read.
    make_pdf(
        outdir / "comment.pdf",
        [
            (1, CATALOG),
            (2, PAGES_1),
            (3, page(4, "/F1 5 0 R")),
            (4, stream("% (fake) Tj in a comment\nBT /F1 24 Tf (Real) Tj ET")),
            (5, SIMPLE_FONT),
        ],
    )

    # A TJ array whose literal contains ']'.
    make_pdf(
        outdir / "bracket.pdf",
        [
            (1, CATALOG),
            (2, PAGES_1),
            (3, page(4, "/F1 5 0 R")),
            (4, stream("BT /F1 24 Tf [(a]b) 10 (c)] TJ ET")),
            (5, SIMPLE_FONT),
        ],
    )

    # Page contents numbered against document order (page 1 = obj 9).
    make_pdf(
        outdir / "order.pdf",
        [
            (1, "<< /Type /Catalog /Pages 2 0 R >>"),
            (2, PAGES_2),
            (3, page(9, "/F1 5 0 R")),
            (9, stream("BT /F1 24 Tf (PAGEONE) Tj ET")),
            (6, page(4, "/F1 5 0 R")),
            (4, stream("BT /F1 24 Tf (PAGETWO) Tj ET")),
            (5, SIMPLE_FONT),
        ],
    )

    # RunLengthDecode content, one literal run.
    rl_text = b"BT /F1 24 Tf (Run length) Tj ET"
    rl_body = bytes([len(rl_text) - 1]) + rl_text + bytes([128])
    rl_stream = (
        f"<< /Length {len(rl_body)} /Filter /RunLengthDecode >>\nstream\n".encode()
        + rl_body
        + b"\nendstream"
    )
    make_pdf(
        outdir / "runlength.pdf",
        [(1, CATALOG), (2, PAGES_1), (3, page(4, "/F1 5 0 R")), (4, rl_stream), (5, SIMPLE_FONT)],
    )

    # LZWDecode content long enough to widen codes past 9 bits.
    lzw_data = lzw_encode(lzw_content())
    lzw_stream = (
        f"<< /Length {len(lzw_data)} /Filter /LZWDecode >>\nstream\n".encode()
        + lzw_data
        + b"\nendstream"
    )
    make_pdf(
        outdir / "lzw.pdf",
        [(1, CATALOG), (2, PAGES_1), (3, page(4)), (4, lzw_stream)],
    )

    # Page tree /Count hidden inside a compressed object stream.
    header = "6 0 "
    packed_inner = "<< /Type /Pages /Kids [3 0 R] /Count 5 >>"
    comp = zlib.compress((header + packed_inner).encode("latin1"))
    objstm = (
        f"<< /Type /ObjStm /N 1 /First {len(header)} /Length {len(comp)} "
        "/Filter /FlateDecode >>\nstream\n".encode()
        + comp
        + b"\nendstream"
    )
    make_pdf(
        outdir / "objstmcount.pdf",
        [
            (1, "<< /Type /Catalog /Pages 6 0 R >>"),
            (3, page(4, "/F1 5 0 R")),
            (4, stream("BT /F1 24 Tf (Hello) Tj ET")),
            (5, SIMPLE_FONT),
            (6, objstm),
        ],
    )

    # Glyph-code bytes in a literal: must be refused, not served as text.
    make_pdf(
        outdir / "ctrl.pdf",
        [
            (1, CATALOG),
            (2, PAGES_1),
            (3, page(4, "/F1 5 0 R")),
            (4, stream("BT /F1 24 Tf (A\x01\x02B) Tj ET")),
            (5, SIMPLE_FONT),
        ],
    )

    # No shown text at all.
    make_pdf(
        outdir / "blank.pdf",
        [(1, CATALOG), (2, PAGES_1), (3, page(4)), (4, stream("BT ET"))],
    )

    (outdir / "pic.png").write_bytes(b"\x89PNG\r\n\x1a\n" + b"\x00" * 64)
    (outdir / "blob.bin").write_bytes(bytes([0, 1, 2, 65, 0, 66]))
    (outdir / "fake.pdf").write_bytes(b"just a text plan")


# --------------------------------------------------------------------------
# Expectations and the check itself
# --------------------------------------------------------------------------

# (filename, status, exact text or None, substrings that must appear,
#  pages or None, error substring or None)
EXPECTATIONS = [
    ("real.docx", 200, "Hello from a real docx after tab & entity ©\n\nSecond paragraph", None, None, None),
    ("collision.pdf", 200, "A\n\nX", None, 2, None),
    ("predictor.pdf", 200, "PredictorWorks", None, 1, None),
    ("diff.pdf", 200, "BB", None, 1, None),
    ("nested.pdf", 200, "Hello (world) again", None, None, None),
    ("comment.pdf", 200, "Real", None, None, None),
    ("bracket.pdf", 200, "a]bc", None, None, None),
    ("order.pdf", 200, "PAGEONE\n\nPAGETWO", None, 2, None),
    ("runlength.pdf", 200, "Run length", None, None, None),
    ("lzw.pdf", 200, None, ["Line 0:", "Line 89:"], None, None),
    ("objstmcount.pdf", 200, "Hello", None, 5, None),
    ("ctrl.pdf", 422, None, None, None, "no selectable text"),
    ("blank.pdf", 422, None, None, None, "no selectable text"),
    ("pic.png", 422, None, None, None, "Images can't be read"),
    ("blob.bin", 422, None, None, None, "doesn't look like text"),
    ("fake.pdf", 200, "just a text plan", None, None, None),
]


def post_file(base: str, path: Path):
    data = path.read_bytes()
    boundary = "----PyFixtureBoundary7MA4YWxkTrZu0gW"
    body = b"".join(
        [
            f"--{boundary}\r\n".encode(),
            f'Content-Disposition: form-data; name="file"; filename="{path.name}"\r\n'.encode(),
            b"Content-Type: application/octet-stream\r\n\r\n",
            data,
            b"\r\n",
            f"--{boundary}--\r\n".encode(),
        ]
    )
    req = urllib.request.Request(
        base.rstrip("/") + "/api/extract",
        data=body,
        method="POST",
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            return resp.status, json.loads(resp.read() or b"{}")
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            return e.code, json.loads(raw or b"{}")
        except json.JSONDecodeError:
            return e.code, {"error": raw.decode("utf-8", "replace")[:200]}


def check(base: str, fixture_dir: Path) -> int:
    failures = 0
    for name, status, exact, contains, pages, error_sub in EXPECTATIONS:
        path = fixture_dir / name
        if not path.exists():
            print(f"FAIL {name}: fixture missing (run generate first)")
            failures += 1
            continue
        try:
            got_status, body = post_file(base, path)
        except Exception as e:  # connection refused etc.
            print(f"FAIL {name}: could not reach {base}: {e}")
            failures += 1
            continue

        problems = []
        if got_status != status:
            problems.append(f"status {got_status} != {status}")
        if exact is not None and body.get("text") != exact:
            problems.append(f"text {body.get('text')!r} != {exact!r}")
        for sub in contains or []:
            if sub not in (body.get("text") or ""):
                problems.append(f"text missing {sub!r}")
        if pages is not None and body.get("pages") != pages:
            problems.append(f"pages {body.get('pages')!r} != {pages!r}")
        if error_sub is not None and error_sub not in (body.get("error") or ""):
            problems.append(f"error {body.get('error')!r} lacks {error_sub!r}")

        if problems:
            failures += 1
            print(f"FAIL {name}: " + "; ".join(problems))
        else:
            print(f"ok   {name}")
    print(f"\n{len(EXPECTATIONS) - failures}/{len(EXPECTATIONS)} passed against {base}")
    return 1 if failures else 0


def parity_check() -> int:
    """scripts/extract_docx.py must agree with the TypeScript reader's output."""
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from extract_docx import extract_docx_text

    failures = 0

    def expect(name: str, data: bytes, expected: str) -> None:
        nonlocal failures
        got = extract_docx_text(data)
        if got == expected:
            print(f"ok   parity {name}")
        else:
            failures += 1
            print(f"FAIL parity {name}: {got!r} != {expected!r}")

    with tempfile.TemporaryDirectory(prefix="load-bearing-parity-") as td:
        build_fixtures(Path(td))
        expect(
            "real.docx",
            (Path(td) / "real.docx").read_bytes(),
            "Hello from a real docx after tab & entity \u00a9\n\nSecond paragraph",
        )

    # Header/footer ordering, built here so the case needs no fixture file.
    bio = io.BytesIO()
    ns = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
    with zipfile.ZipFile(bio, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr(
            "word/header1.xml",
            f"<w:hdr {ns}><w:p><w:r><w:t>Header text</w:t></w:r></w:p></w:hdr>",
        )
        z.writestr(
            "word/document.xml",
            f"<w:document {ns}><w:body><w:p><w:r><w:t>Body text</w:t></w:r></w:p></w:body></w:document>",
        )
    expect("header-order.docx", bio.getvalue(), "Body text\n\nHeader text")

    expect("not-a-docx", b"not a zip package", "")

    print(f"\nparity: {failures} failure(s)")
    return 1 if failures else 0


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = parser.add_subparsers(dest="command", required=True)

    p_gen = sub.add_parser("generate", help="write the fixture files")
    p_gen.add_argument("outdir", nargs="?", default="fixtures")

    sub.add_parser("parity", help="compare scripts/extract_docx.py against the expected texts")

    p_check = sub.add_parser("check", help="POST fixtures to a running app and compare")
    p_check.add_argument("fixture_dir", nargs="?")
    p_check.add_argument("--base", default="http://localhost:3000")

    args = parser.parse_args(argv)

    if args.command == "parity":
        return parity_check()

    if args.command == "generate":
        build_fixtures(Path(args.outdir))
        print(f"wrote {len(EXPECTATIONS)} fixtures to {args.outdir}")
        return 0

    if args.fixture_dir:
        return check(args.base, Path(args.fixture_dir))
    with tempfile.TemporaryDirectory(prefix="load-bearing-fixtures-") as td:
        build_fixtures(Path(td))
        return check(args.base, Path(td))


if __name__ == "__main__":
    sys.exit(main())
