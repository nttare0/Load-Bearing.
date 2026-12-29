#!/usr/bin/env python3
"""Extract paragraph text from .docx files (standard library only).

The offline twin of the app's TypeScript DOCX reader (`lib/extract.ts`):
same entry order (word/document.xml, then headers and footers), same
tab/break behaviour — but built on `zipfile` + `ElementTree`, so the XML
is parsed as XML rather than scraped with regexes. Namespaces, entities
(`&#169;`, `&amp;`), nested runs and hyperlinks need no hand-rolled
handling, and a part that is not XML is skipped instead of misread.

Usage:
    python3 scripts/extract_docx.py FILE.docx [FILE.docx ...]

Prints each file's text; with several files each block is preceded by a
`--- name` header line. Exit status is non-zero if any file could not be
read. Parity with the TypeScript reader is checked by
`scripts/attachment_fixtures.py parity`.
"""

import io
import re
import sys
import zipfile
import xml.etree.ElementTree as ET


def _local(tag: str) -> str:
    """Namespace-free element name: '{...}p' -> 'p'."""
    return tag.rsplit("}", 1)[-1] if "}" in tag else tag


def _rank(name: str) -> int:
    low = name.lower()
    if low == "word/document.xml":
        return 0
    if low.startswith("word/header") or low.startswith("word/footer"):
        return 1
    return 2


def _paragraph_text(p: ET.Element) -> str:
    parts = []

    def rec(el: ET.Element) -> None:
        for child in el:
            tag = _local(child.tag)
            if tag == "p":
                continue  # textbox paragraphs are their own paragraphs
            if tag == "t":
                parts.append(child.text or "")
            elif tag == "tab":
                parts.append(" ")
            elif tag in ("br", "cr"):
                parts.append("\n")
            else:
                rec(child)

    rec(p)
    return "".join(parts)


def _paragraphs(root: ET.Element) -> list:
    out = []

    def rec(el: ET.Element) -> None:
        if _local(el.tag) == "p":
            text = _paragraph_text(el)
            if text:
                out.append(text)
        for child in el:
            rec(child)

    rec(root)
    return out


def _tidy(text: str) -> str:
    """Mirrors `tidy()` in lib/extract.ts."""
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return "\n".join(line.strip() for line in text.split("\n")).strip()


def extract_docx_text(data: bytes) -> str:
    """Paragraph text of a .docx package, or '' when it is not one."""
    try:
        zf = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile:
        return ""

    entries = [
        info
        for info in zf.infolist()
        if not info.is_dir() and info.filename.lower().endswith(".xml")
    ]
    # Stable sort: document first, then headers/footers, in package order.
    entries.sort(key=lambda info: _rank(info.filename))

    pieces = []
    for info in entries:
        try:
            root = ET.fromstring(zf.read(info.filename))
        except (ET.ParseError, KeyError):
            continue
        pieces.extend(_paragraphs(root))
    return _tidy("\n\n".join(pieces))


def main(argv=None) -> int:
    paths = list(sys.argv[1:] if argv is None else argv)
    if not paths:
        print(__doc__.strip().splitlines()[-3].strip(), file=sys.stderr)
        print("usage: python3 scripts/extract_docx.py FILE.docx [...]", file=sys.stderr)
        return 2

    status = 0
    for path in paths:
        try:
            with open(path, "rb") as fh:
                data = fh.read()
        except OSError as e:
            print(f"{path}: {e}", file=sys.stderr)
            status = 1
            continue
        if len(paths) > 1:
            print(f"--- {path}")
        print(extract_docx_text(data))
    return status


if __name__ == "__main__":
    sys.exit(main())
