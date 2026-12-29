import { inflateRawSync, inflateSync } from "node:zlib";

/**
 * Text extraction with no dependencies: just enough PDF and DOCX reading to
 * get a pasted-in plan out of the common file formats.
 *
 * Deliberately conservative. If the text cannot be read, say so rather than
 * handing the model a wall of mojibake — a bad extraction produces confident
 * nonsense, which is the one thing this tool must not do.
 *
 * PDF text comes in three wirings: literal strings `(text) Tj`, hex strings
 * `<48656C6C6F> Tj`, and CID fonts whose bytes are glyph codes mapped to
 * characters by a ToUnicode CMap stream. All three are understood here;
 * bytes that map to nothing printable are left out rather than guessed at.
 */

/**
 * How many pages a PDF has, read from its page tree, or null when the file does
 * not say. The root of the tree carries the total in /Count; if that is hidden
 * (inside a compressed object stream), the page objects themselves are counted.
 * Null rather than a guess: a wrong count is a confident lie.
 */
export function pdfPageCount(buffer: Buffer): number | null {
  const raw = buffer.toString("latin1");

  let fromTree = 0;
  for (const match of raw.matchAll(/\/Type\s*\/Pages\b[^>]*?\/Count\s+(\d+)/g)) {
    fromTree = Math.max(fromTree, Number(match[1]));
  }
  for (const match of raw.matchAll(/\/Count\s+(\d+)[^>]*?\/Type\s*\/Pages\b/g)) {
    fromTree = Math.max(fromTree, Number(match[1]));
  }
  if (fromTree > 0) return fromTree;

  const leaves = raw.match(/\/Type\s*\/Page(?![A-Za-z])/g)?.length ?? 0;
  return leaves > 0 ? leaves : null;
}

/** Text-showing operators: `(text) Tj`, `<4869> Tj`, their `'`/`"` forms, `[(a)<62>] TJ`. */
const TEXT_OPERAND =
  /\((?:\\.|[^\\()])*\)\s*(?:Tj|'|")|<[0-9A-Fa-f\s]+>\s*(?:Tj|'|")|\[(?:[^\]]*)\]\s*TJ/g;

export async function extractPdfText(buffer: Buffer): Promise<string> {
  const raw = buffer.toString("latin1");
  const pieces: string[] = [];

  // Decoded streams, once: content streams carry the text, and ToUnicode
  // CMap streams say how a CID font's codes map back to characters.
  // "stream" must be followed by CRLF or LF, and we read to the matching
  // "endstream". Filters (ASCII85, Flate) are applied in the order the
  // object dictionary declares them, which is how ReportLab-produced PDFs
  // are written.
  const streams: string[] = [];
  const streamRegex = /stream\r?\n([\s\S]*?)endstream/g;
  let match: RegExpExecArray | null;
  while ((match = streamRegex.exec(raw)) !== null) {
    const content = decodeStream(match[1]);
    if (content) streams.push(content);
  }

  const cmap = new Map<number, string>();
  for (const stream of streams) {
    if (stream.includes("begincmap")) parseToUnicodeCMap(stream, cmap);
  }

  for (const content of streams) {
    const bits = content.match(TEXT_OPERAND);
    if (!bits) continue;

    let chunk = "";
    for (const bit of bits) {
      chunk += decodeTextChunk(bit, cmap);
      chunk += " ";
    }
    if (chunk.trim()) pieces.push(chunk.trim());
  }

  // Fall back to any uncompressed camera-ready text.
  if (pieces.length === 0) {
    const bits = raw.match(TEXT_OPERAND);
    if (bits) {
      for (const bit of bits) pieces.push(decodeTextChunk(bit, cmap));
    }
  }

  return tidy(pieces.join("\n\n"));
}

/**
 * One shown-text operand (`(a) Tj`, `<62> Tj`, `[(a) <62>] TJ`) as plain
 * text: its literal and hex strings in order, each decoded as far as the
 * evidence allows.
 */
function decodeTextChunk(chunk: string, cmap: Map<number, string>): string {
  let out = "";
  for (const m of chunk.matchAll(/\((?:\\.|[^\\()])*\)|<([0-9A-Fa-f\s]*)>/g)) {
    out += m[0].startsWith("(")
      ? decodeBytes(literalBytes(m[0]), cmap, true) ?? latin1(literalBytes(m[0]))
      : decodeBytes(hexBytes(m[1] ?? ""), cmap, false) ?? "";
  }
  return out;
}

/**
 * Bytes to text. With a CMap, codes that mostly map are decoded through it
 * (unmapped codes are skipped, never guessed). Without one, plain printable
 * bytes pass through when `allowLatin1` — literal strings have always been
 * trusted that way; hex strings are only trusted when every byte is
 * printable, so a binary blob that happens to sit near a Tj is left out.
 */
function decodeBytes(
  bytes: number[],
  cmap: Map<number, string>,
  allowLatin1: boolean
): string | null {
  if (cmap.size > 0 && bytes.length >= 2) {
    const twoByte = decodeCodes(bytes, 2, cmap);
    if (twoByte !== null) return twoByte;
    const oneByte = decodeCodes(bytes, 1, cmap);
    if (oneByte !== null) return oneByte;
  }
  if (allowLatin1) return latin1(bytes);
  return bytes.every((b) => b === 0x09 || b === 0x0a || b === 0x0d || (b >= 0x20 && b <= 0x7e))
    ? latin1(bytes)
    : null;
}

/** Decode fixed-width codes through the CMap; needs at least half to map. */
function decodeCodes(
  bytes: number[],
  width: 1 | 2,
  cmap: Map<number, string>
): string | null {
  if (width === 2 && bytes.length % 2 !== 0) return null;
  let mapped = 0;
  let out = "";
  for (let i = 0; i + width <= bytes.length; i += width) {
    let code = 0;
    for (let j = 0; j < width; j++) code = code * 256 + bytes[i + j];
    const ch = cmap.get(code);
    if (ch !== undefined) {
      mapped += 1;
      out += ch;
    }
  }
  const total = bytes.length / width;
  return total > 0 && mapped / total >= 0.5 ? out : null;
}

function latin1(bytes: readonly number[]): string {
  return bytes.map((b) => String.fromCharCode(b)).join("");
}

/** A literal string's bytes, escapes undone exactly as they always were. */
function literalBytes(s: string): number[] {
  const inner = s
    .slice(1, -1)
    .replace(/\\([nrtbf])/g, (_m, c: string) => {
      const escapes: Record<string, string> = { n: "\n", r: "\r", t: "\t", b: "", f: "" };
      return escapes[c] ?? "";
    })
    .replace(/\\([0-7]{1,3})/g, (_m, oct) => String.fromCharCode(parseInt(oct, 8)))
    .replace(/\\(.)/g, "$1");
  return [...inner].map((ch) => ch.charCodeAt(0) & 0xff);
}

function hexBytes(hex: string): number[] {
  const clean = hex.replace(/[^0-9A-Fa-f]/g, "");
  const even = clean.length % 2 === 0 ? clean : `${clean}0`;
  const bytes: number[] = [];
  for (let i = 0; i < even.length; i += 2) {
    bytes.push(parseInt(even.slice(i, i + 2), 16));
  }
  return bytes;
}

/**
 * A ToUnicode CMap (`beginbfchar` pairs and `beginbfrange` ranges) as
 * code → character. Destinations are UTF-16BE hex; a sequential range
 * increments the destination's last code unit, per the CMap spec.
 */
function parseToUnicodeCMap(text: string, into: Map<number, string>): void {
  for (const block of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const pair of block[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) {
      into.set(parseInt(pair[1], 16), String.fromCharCode(...utf16Units(pair[2])));
    }
  }
  for (const block of text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const line of block[1].split(/\r?\n/)) {
      const array = line.match(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*\[([^\]]*)\]/);
      if (array) {
        const lo = parseInt(array[1], 16);
        const dsts = [...array[3].matchAll(/<([0-9A-Fa-f]+)>/g)].map((m) => m[1]);
        dsts.forEach((dst, i) => {
          into.set(lo + i, String.fromCharCode(...utf16Units(dst)));
        });
        continue;
      }
      const seq = line.match(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/);
      if (!seq) continue;
      const lo = parseInt(seq[1], 16);
      const hi = parseInt(seq[2], 16);
      const base = utf16Units(seq[3]);
      if (base.length === 0) continue;
      for (let code = lo; code <= hi && code < lo + 65536; code++) {
        const units = [...base];
        units[units.length - 1] += code - lo;
        into.set(code, String.fromCharCode(...units));
      }
    }
  }
}

/** UTF-16BE hex to code units (`<00410042>` → [0x41, 0x42]). */
function utf16Units(hex: string): number[] {
  const bytes = hexBytes(hex);
  const units: number[] = [];
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    units.push(bytes[i] * 256 + bytes[i + 1]);
  }
  return units;
}

/** Undo whichever filters a stream uses. Returns "" if nothing readable. */
function decodeStream(body: string): string {
  let data: Buffer = Buffer.from(body, "latin1");

  const trimmed = body.trim();
  if (trimmed.endsWith("~>")) {
    const decoded = ascii85Decode(trimmed);
    if (decoded) data = decoded;
  } else if (/^[0-9a-fA-F\s]+>?$/.test(trimmed.slice(0, 64)) && trimmed.endsWith(">")) {
    const decoded = asciiHexDecode(trimmed);
    if (decoded) data = decoded;
  }

  for (const inflate of [inflateSync, inflateRawSync]) {
    try {
      return inflate(data).toString("latin1");
    } catch {
      // try the next one
    }
  }

  // Some streams are stored with /FlateDecode but no zlib header — try the
  // raw body once more before giving up and treating it as plain text.
  const text = data.toString("latin1");
  return /\((?:\\.|[^\\()])*\)\s*(?:Tj|'|")|<[0-9A-Fa-f\s]+>\s*(?:Tj|'|")|\[(?:[^\]]*)\]\s*TJ/.test(text)
    ? text
    : "";
}

function ascii85Decode(input: string): Buffer | null {
  const clean = input.replace(/\s+/g, "").replace(/^<~/, "").replace(/~>$/, "");
  const out: number[] = [];
  let group: number[] = [];

  for (let i = 0; i < clean.length; i++) {
    const char = clean[i];
    if (char === "z" && group.length === 0) {
      out.push(0, 0, 0, 0);
      continue;
    }
    const code = char.charCodeAt(0) - 33;
    if (code < 0 || code > 84) return null;
    group.push(code);
    if (group.length === 5) {
      let value = 0;
      for (const digit of group) value = value * 85 + digit;
      out.push((value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff);
      group = [];
    }
  }

  if (group.length > 0) {
    const padding = 5 - group.length;
    while (group.length < 5) group.push(84);
    let value = 0;
    for (const digit of group) value = value * 85 + digit;
    const bytes = [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff];
    out.push(...bytes.slice(0, 4 - padding));
  }

  return out.length ? Buffer.from(out) : null;
}

function asciiHexDecode(input: string): Buffer | null {
  const clean = input.replace(/[^0-9a-fA-F]/g, "");
  if (!clean.length) return null;
  const even = clean.length % 2 === 0 ? clean : `${clean}0`;
  return Buffer.from(even, "hex");
}

export async function extractDocxText(buffer: Buffer): Promise<string> {
  const raw = buffer.toString("latin1");
  const pieces: string[] = [];
  const regex = /stream\r?\n?([\s\S]*?)endstream/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(raw)) !== null) {
    try {
      const xml = inflateRawSync(Buffer.from(match[1], "latin1")).toString("utf8");
      if (!/<w:t[\s>]/.test(xml)) continue;

      const paragraphs = xml.split(/<\/w:p>/);
      for (const paragraph of paragraphs) {
        const texts = Array.from(paragraph.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g)).map((m) =>
          decodeXml(m[1])
        );
        if (texts.length) pieces.push(texts.join(""));
      }
    } catch {
      // Not a compressed document part; skip it.
    }
  }

  return tidy(pieces.join("\n\n"));
}

function decodeXml(text: string): string {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/** Rough, readable HTML-to-text. Good enough to analyse a pasted plan. */
export function htmlToText(html: string): string {
  return tidy(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
      .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
      .replace(/<\/(p|div|section|article|h[1-6]|li|tr)>/gi, "\n\n")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<li[^>]*>/gi, "- ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
  );
}

function tidy(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .trim();
}
