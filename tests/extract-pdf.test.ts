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
