import { test } from "node:test";
import assert from "node:assert/strict";
import { deflateSync } from "node:zlib";
import { extractPdfText } from "../lib/extract";

/**
 * The hand-rolled PDF extractor against the three ways producers write
 * text: literal strings (ReportLab), hex strings (WinAnsi fonts from
 * LaTeX/Word), and CID fonts whose codes only mean anything through a
 * ToUnicode CMap (the modern default). The first case always worked; the
 * others silently read as empty, which sent users a "may be a scan"
 * error for PDFs with perfectly selectable text.
 *
 * Fixtures are minimal one-page PDFs built here — same shape, no binary
 * blobs checked in.
 */

function streamObject(text: string): Buffer {
  const data = deflateSync(Buffer.from(text, "latin1"));
  return Buffer.concat([
    Buffer.from(`<< /Length ${data.length} /Filter /FlateDecode >>\nstream\n`, "latin1"),
    data,
    Buffer.from("\nendstream", "latin1"),
  ]);
}

function buildPdf(
  content: string,
  extra: { font?: string; extraObjects?: Buffer[] } = {}
): Buffer {
  const objs: Buffer[] = [
    Buffer.from("<< /Type /Catalog /Pages 2 0 R >>", "latin1"),
    Buffer.from("<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "latin1"),
    Buffer.from(
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
      "latin1"
    ),
    streamObject(content),
    Buffer.from(
      extra.font ??
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
      "latin1"
    ),
    ...(extra.extraObjects ?? []),
  ];

  const parts: Buffer[] = [Buffer.from("%PDF-1.4\n", "latin1")];
  const offsets: number[] = [];
  let length = parts[0].length;
  for (let i = 0; i < objs.length; i++) {
    offsets.push(length);
    const head = Buffer.from(`${i + 1} 0 obj\n`, "latin1");
    const tail = Buffer.from("\nendobj\n", "latin1");
    parts.push(head, objs[i], tail);
    length += head.length + objs[i].length + tail.length;
  }
  const xrefAt = length;
  let xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) xref += `${String(off).padStart(10, "0")} 00000 n \n`;
  xref += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`;
  parts.push(Buffer.from(xref, "latin1"));
  return Buffer.concat(parts);
}

const CID_FONT =
  "<< /Type /Font /Subtype /Type0 /BaseFont /FakeCID /Encoding /Identity-H /DescendantFonts [6 0 R] /ToUnicode 7 0 R >>";
const CID_DESCENDANT =
  "<< /Type /Font /Subtype /CIDFontType2 /BaseFont /FakeCID /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /DW 1000 >>";

function cmapObject(body: string): Buffer {
  return streamObject(
    `/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n` +
      `/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n` +
      `/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n` +
      `1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${body}\n` +
      `endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`
  );
}

function cidPdf(content: string, cmapBody: string): Buffer {
  return buildPdf(content, {
    font: CID_FONT,
    extraObjects: [Buffer.from(CID_DESCENDANT, "latin1"), cmapObject(cmapBody)],
  });
}

test("literal strings still read as they always did", async () => {
  const pdf = buildPdf("BT /F1 24 Tf 72 720 Td (Hello literal world) Tj ET");
  assert.equal(await extractPdfText(pdf), "Hello literal world");
});

test("hex strings in a WinAnsi font read as their bytes", async () => {
  const pdf = buildPdf("BT /F1 24 Tf 72 720 Td <48656C6C6F2068657820776F726C64> Tj ET");
  assert.equal(await extractPdfText(pdf), "Hello hex world");
});

test("a TJ array keeps its hex parts instead of dropping them", async () => {
  const pdf = buildPdf("BT /F1 24 Tf 72 720 Td [(Hel) 20 <6C6F> <21>] TJ ET");
  assert.equal(await extractPdfText(pdf), "Hello!");
});

test("CID codes decode through the ToUnicode bfchar map", async () => {
  const pdf = cidPdf(
    "BT /F1 24 Tf 72 720 Td <00010002000300030004> Tj ET <0005> Tj ET",
    "5 beginbfchar\n<0001> <0048>\n<0002> <0065>\n<0003> <006C>\n<0004> <006F>\n<0005> <0021>\nendbfchar"
  );
  const text = await extractPdfText(pdf);
  assert.match(text, /Hello/);
  assert.match(text, /!/);
});

test("CID codes decode through a sequential bfrange", async () => {
  const pdf = cidPdf(
    "BT /F1 24 Tf 72 720 Td <000100020003> Tj ET",
    "1 beginbfrange\n<0001> <0003> <0041>\nendbfrange"
  );
  assert.equal(await extractPdfText(pdf), "ABC");
});

test("CID codes decode through an array bfrange", async () => {
  const pdf = cidPdf(
    "BT /F1 24 Tf 72 720 Td <00010002> Tj ET",
    "1 beginbfrange\n<0001> <0002> [<0041> <0042>]\nendbfrange"
  );
  assert.equal(await extractPdfText(pdf), "AB");
});

test("literal strings carrying CID bytes are remapped too", async () => {
  const pdf = cidPdf(
    String.raw`BT /F1 24 Tf 72 720 Td (\000\001\000\002) Tj ET`,
    "2 beginbfchar\n<0001> <0041>\n<0002> <0042>\nendbfchar"
  );
  assert.equal(await extractPdfText(pdf), "AB");
});

test("a page with no text at all still reads as empty", async () => {
  const pdf = buildPdf("BT /F1 24 Tf 72 720 Td ET");
  assert.equal(await extractPdfText(pdf), "");
});

test("unmappable, non-printable hex is left out rather than guessed", async () => {
  const pdf = buildPdf("BT /F1 24 Tf 72 720 Td <0102030405060708> Tj ET");
  assert.equal(await extractPdfText(pdf), "");
});

/**
 * Multi-font files: the same code means different characters in different
 * fonts, so decoding must follow the font each operand was drawn with.
 * (A single merged map garbled a real blueprint PDF into substitution
 * soup — letters dropped and swapped fragment by fragment.)
 */
function makePdf(entries: Array<readonly [number, string | Buffer]>): Buffer {
  const sorted = [...entries].sort((a, b) => a[0] - b[0]);
  const parts: Buffer[] = [Buffer.from("%PDF-1.4\n", "latin1")];
  const offsets = new Map<number, number>();
  let length = parts[0].length;
  for (const [num, body] of sorted) {
    const buf = Buffer.isBuffer(body) ? body : Buffer.from(body, "latin1");
    offsets.set(num, length);
    const head = Buffer.from(`${num} 0 obj\n`, "latin1");
    const tail = Buffer.from("\nendobj\n", "latin1");
    parts.push(head, buf, tail);
    length += head.length + buf.length + tail.length;
  }
  const maxNum = sorted[sorted.length - 1][0];
  let xref = `xref\n0 ${maxNum + 1}\n0000000000 65535 f \n`;
  for (let n = 1; n <= maxNum; n++) {
    const off = offsets.get(n);
    xref += off === undefined ? "0000000000 65535 f \n" : `${String(off).padStart(10, "0")} 00000 n \n`;
  }
  xref += `trailer\n<< /Size ${maxNum + 1} /Root 1 0 R >>\nstartxref\n${length}\n%%EOF\n`;
  parts.push(Buffer.from(xref, "latin1"));
  return Buffer.concat(parts);
}

const CATALOG = "<< /Type /Catalog /Pages 2 0 R >>";
const PAGES = "<< /Type /Pages /Kids [3 0 R] /Count 1 >>";

function pageWithFonts(fontDict: string): string {
  return `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << ${fontDict} >> >> >>`;
}

function cidFont(toUnicodeObj: number): string {
  return `<< /Type /Font /Subtype /Type0 /BaseFont /FakeCID /Encoding /Identity-H /DescendantFonts [9 0 R] /ToUnicode ${toUnicodeObj} 0 R >>`;
}

test("two CID fonts mapping the same code differently each read their own", async () => {
  const pdf = makePdf([
    [1, CATALOG],
    [2, PAGES],
    [3, pageWithFonts("/F2 5 0 R /F3 6 0 R")],
    [4, streamObject("BT /F2 24 Tf <0001> Tj /F3 24 Tf <0001> Tj ET")],
    [5, cidFont(7)],
    [6, cidFont(8)],
    [7, cmapObject("1 beginbfchar\n<0001> <0041>\nendbfchar")],
    [8, cmapObject("1 beginbfchar\n<0001> <0042>\nendbfchar")],
  ]);
  assert.equal(await extractPdfText(pdf), "A B");
});

test("a simple font's literal text is not remapped by a CID font's CMap", async () => {
  const pdf = makePdf([
    [1, CATALOG],
    [2, PAGES],
    [3, pageWithFonts("/F1 5 0 R /F2 6 0 R")],
    [4, streamObject("BT /F1 24 Tf (Hi) Tj /F2 24 Tf <0001> Tj ET")],
    [5, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"],
    [6, cidFont(7)],
    // If the maps were merged, "Hi" (bytes 0x48 0x69) would decode as "Z".
    [7, cmapObject("2 beginbfchar\n<0001> <0058>\n<4869> <005A>\nendbfchar")],
  ]);
  assert.equal(await extractPdfText(pdf), "Hi X");
});

test("a font defined inside an object stream still selects its CMap", async () => {
  const fontDict =
    "<< /Type /Font /Subtype /Type0 /BaseFont /FakeCID /Encoding /Identity-H /ToUnicode 7 0 R >>";
  const header = "6 0 ";
  const decoded = header + fontDict;
  const packed = deflateSync(Buffer.from(decoded, "latin1"));
  const objStm = Buffer.concat([
    Buffer.from(
      `<< /Type /ObjStm /N 1 /First ${header.length} /Length ${packed.length} /Filter /FlateDecode >>\nstream\n`,
      "latin1"
    ),
    packed,
    Buffer.from("\nendstream", "latin1"),
  ]);
  const pdf = makePdf([
    [1, CATALOG],
    [2, PAGES],
    [3, pageWithFonts("/F2 6 0 R")],
    [4, streamObject("BT /F2 24 Tf <0001> Tj ET")],
    [7, cmapObject("1 beginbfchar\n<0001> <0051>\nendbfchar")],
    [8, objStm],
  ]);
  assert.equal(await extractPdfText(pdf), "Q");
});

/** A stream stored with no compression at all, as some producers write CMaps. */
function plainStreamObject(text: string): string {
  return `<< /Length ${Buffer.byteLength(text, "latin1")} >>\nstream\n${text}\nendstream`;
}

test("uncompressed ToUnicode CMaps still decode their fonts", async () => {
  const pdf = makePdf([
    [1, CATALOG],
    [2, PAGES],
    [3, pageWithFonts("/F2 5 0 R /F3 6 0 R")],
    [4, streamObject("BT /F2 24 Tf <0001> Tj /F3 24 Tf <0001> Tj ET")],
    [5, cidFont(7)],
    [6, cidFont(8)],
    [7, plainStreamObject("1 beginbfchar\n<0001> <0041>\nendbfchar")],
    [8, plainStreamObject("1 beginbfchar\n<0001> <0042>\nendbfchar")],
  ]);
  assert.equal(await extractPdfText(pdf), "A B");
});

test("a CMap no font dictionary references rescues an unknown font", async () => {
  const pdf = makePdf([
    [1, CATALOG],
    [2, PAGES],
    [3, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>"],
    [4, streamObject("BT /F9 24 Tf <0001> Tj ET")],
    [5, plainStreamObject("1 beginbfchar\n<0001> <0048>\nendbfchar")],
  ]);
  assert.equal(await extractPdfText(pdf), "H");
});

const SIMPLE_FONT =
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>";

test("a literal string with balanced parentheses is read whole", async () => {
  const pdf = makePdf([
    [1, CATALOG],
    [2, PAGES],
    [3, pageWithFonts("/F1 5 0 R")],
    [4, streamObject("BT /F1 24 Tf (Hello (world) again) Tj ET")],
    [5, SIMPLE_FONT],
  ]);
  assert.equal(await extractPdfText(pdf), "Hello (world) again");
});

test("text inside a content-stream comment is not extracted", async () => {
  const pdf = makePdf([
    [1, CATALOG],
    [2, PAGES],
    [3, pageWithFonts("/F1 5 0 R")],
    [4, streamObject("% (fake) Tj in a comment\nBT /F1 24 Tf (Real) Tj ET")],
    [5, SIMPLE_FONT],
  ]);
  assert.equal(await extractPdfText(pdf), "Real");
});

test("a TJ array whose literal contains ] is read", async () => {
  const pdf = makePdf([
    [1, CATALOG],
    [2, PAGES],
    [3, pageWithFonts("/F1 5 0 R")],
    [4, streamObject("BT /F1 24 Tf [(a]b) 10 (c)] TJ ET")],
    [5, SIMPLE_FONT],
  ]);
  assert.equal(await extractPdfText(pdf), "a]bc");
});

test("a /Differences encoding remaps codes through glyph names", async () => {
  const pdf = makePdf([
    [1, CATALOG],
    [2, PAGES],
    [3, pageWithFonts("/F1 5 0 R")],
    [4, streamObject("BT /F1 24 Tf (AB) Tj ET")],
    [5, "<< /Type /Font /Subtype /TrueType /BaseFont /Fake /Encoding << /Type /Encoding /Differences [65 /uni0042] >> >>"],
  ]);
  // Code 65 is /uni0042 = B; code 66 is unlisted and stays B.
  assert.equal(await extractPdfText(pdf), "BB");
});

test("a /Differences code with an unresolvable glyph name is dropped, not passed through", async () => {
  const pdf = makePdf([
    [1, CATALOG],
    [2, PAGES],
    [3, pageWithFonts("/F1 5 0 R")],
    [4, streamObject("BT /F1 24 Tf (AB) Tj ET")],
    [5, "<< /Type /Font /Subtype /TrueType /BaseFont /Fake /Encoding << /Type /Encoding /Differences [65 /FakeGlyph] >> >>"],
  ]);
  assert.equal(await extractPdfText(pdf), "B");
});

test("control bytes in a literal mark it as glyph codes, not text, and it is dropped", async () => {
  const pdf = makePdf([
    [1, CATALOG],
    [2, PAGES],
    [3, pageWithFonts("/F1 5 0 R")],
    [4, streamObject("BT /F1 24 Tf (A\u0001B) Tj (ok) Tj ET")],
    [5, SIMPLE_FONT],
  ]);
  assert.equal(await extractPdfText(pdf), "ok");
});

test("WinAnsi smart quotes in a hex string of a simple font are read as quotes", async () => {
  const pdf = makePdf([
    [1, CATALOG],
    [2, PAGES],
    [3, pageWithFonts("/F1 5 0 R")],
    [4, streamObject("BT /F1 24 Tf <93486994> Tj ET")],
    [5, SIMPLE_FONT],
  ]);
  assert.equal(await extractPdfText(pdf), "“Hi”");
});

test("/ActualText replaces the glyphs it wraps", async () => {
  const pdf = makePdf([
    [1, CATALOG],
    [2, PAGES],
    [3, pageWithFonts("/F1 5 0 R")],
    [
      4,
      streamObject(
        "/Span << /ActualText (the replacement) >> BDC BT /F1 24 Tf (glyph soup) Tj ET EMC BT /F1 24 Tf (after) Tj ET"
      ),
    ],
    [5, SIMPLE_FONT],
  ]);
  assert.equal(await extractPdfText(pdf), "the replacement after");
});

test("/Artifact marked content (running headers and page furniture) is left out", async () => {
  const pdf = makePdf([
    [1, CATALOG],
    [2, PAGES],
    [3, pageWithFonts("/F1 5 0 R")],
    [
      4,
      streamObject(
        "/Artifact << >> BDC BT /F1 24 Tf (running header) Tj ET EMC BT /F1 24 Tf (body text) Tj ET"
      ),
    ],
    [5, SIMPLE_FONT],
  ]);
  assert.equal(await extractPdfText(pdf), "body text");
});

const TWO_PAGES = "<< /Type /Pages /Kids [3 0 R 6 0 R] /Count 2 >>";

test("the same font name defined differently on two pages decodes per page", async () => {
  const pdf = makePdf([
    [1, CATALOG],
    [2, TWO_PAGES],
    [3, pageWithFonts("/F2 7 0 R")],
    [4, streamObject("BT /F2 24 Tf <0001> Tj ET")],
    [6, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 8 0 R /Resources << /Font << /F2 9 0 R >> >> >>"],
    [7, cidFont(10)],
    [8, streamObject("BT /F2 24 Tf <0001> Tj ET")],
    [9, cidFont(11)],
    [10, cmapObject("1 beginbfchar\n<0001> <0041>\nendbfchar")],
    [11, cmapObject("1 beginbfchar\n<0001> <0058>\nendbfchar")],
  ]);
  assert.equal(await extractPdfText(pdf), "A\n\nX");
});

test("pages extract in document order, not object-number order", async () => {
  const pdf = makePdf([
    [1, CATALOG],
    [2, TWO_PAGES],
    [3, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 9 0 R /Resources << /Font << /F1 5 0 R >> >> >>"],
    [9, streamObject("BT /F1 24 Tf (PAGEONE) Tj ET")],
    [6, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>"],
    [4, streamObject("BT /F1 24 Tf (PAGETWO) Tj ET")],
    [5, SIMPLE_FONT],
  ]);
  assert.equal(await extractPdfText(pdf), "PAGEONE\n\nPAGETWO");
});

test("a font defined inline in the resources still selects its CMap", async () => {
  const pdf = makePdf([
    [1, CATALOG],
    [2, PAGES],
    [
      3,
      pageWithFonts(
        "/F2 << /Type /Font /Subtype /Type0 /BaseFont /FakeCID /Encoding /Identity-H /ToUnicode 7 0 R >>"
      ),
    ],
    [4, streamObject("BT /F2 24 Tf <0001> Tj ET")],
    [7, cmapObject("1 beginbfchar\n<0001> <0051>\nendbfchar")],
  ]);
  assert.equal(await extractPdfText(pdf), "Q");
});

/** A FlateDecode stream whose rows carry PNG predictor bytes (first row Sub-filtered). */
function predictedStreamObject(text: string, columns = 8): Buffer {
  const raw = Buffer.from(text, "latin1");
  const rows: Buffer[] = [];
  for (let off = 0; off < raw.length; off += columns) {
    const padded = Buffer.alloc(columns);
    raw.subarray(off, off + columns).copy(padded);
    const enc = Buffer.alloc(columns + 1);
    if (rows.length === 0) {
      enc[0] = 1; // Sub: each byte stored as its difference from the left
      enc[1] = padded[0];
      for (let j = 1; j < columns; j++) enc[j + 1] = (padded[j] - padded[j - 1]) & 0xff;
    } else {
      enc[0] = 0; // None
      padded.copy(enc, 1);
    }
    rows.push(enc);
  }
  const data = deflateSync(Buffer.concat(rows));
  return Buffer.concat([
    Buffer.from(
      `<< /Length ${data.length} /Filter /FlateDecode /DecodeParms << /Predictor 12 /Columns ${columns} >> >>\nstream\n`,
      "latin1"
    ),
    data,
    Buffer.from("\nendstream", "latin1"),
  ]);
}

test("a FlateDecode stream with a PNG predictor is un-predicted before scanning", async () => {
  const pdf = makePdf([
    [1, CATALOG],
    [2, PAGES],
    [3, pageWithFonts("/F1 5 0 R")],
    [4, predictedStreamObject("BT /F1 24 Tf (Predictor works) Tj ET")],
    [5, SIMPLE_FONT],
  ]);
  assert.equal(await extractPdfText(pdf), "Predictor works");
});

/** A RunLengthDecode stream holding the whole content as one literal run. */
function runLengthStreamObject(text: string): Buffer {
  const raw = Buffer.from(text, "latin1");
  assert.ok(raw.length < 128);
  const body = Buffer.concat([Buffer.from([raw.length - 1]), raw, Buffer.from([128])]);
  return Buffer.concat([
    Buffer.from(`<< /Length ${body.length} /Filter /RunLengthDecode >>\nstream\n`, "latin1"),
    body,
    Buffer.from("\nendstream", "latin1"),
  ]);
}

test("a RunLengthDecode content stream is read", async () => {
  const pdf = makePdf([
    [1, CATALOG],
    [2, PAGES],
    [3, pageWithFonts("/F1 5 0 R")],
    [4, runLengthStreamObject("BT /F1 24 Tf (Run length) Tj ET")],
    [5, SIMPLE_FONT],
  ]);
  assert.equal(await extractPdfText(pdf), "Run length");
});

test("an LZWDecode content stream is read (bytes produced by an independent encoder)", async () => {
  const data = Buffer.from(
    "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",
    "base64"
  );
  const stream = Buffer.concat([
    Buffer.from(`<< /Length ${data.length} /Filter /LZWDecode >>\nstream\n`, "latin1"),
    data,
    Buffer.from("\nendstream", "latin1"),
  ]);
  const pdf = makePdf([
    [1, CATALOG],
    [2, PAGES],
    [3, pageWithFonts("")],
    [4, stream],
  ]);
  const text = await extractPdfText(pdf);
  assert.match(text, /Line 0:/);
  assert.match(text, /Line 89:/);
});
