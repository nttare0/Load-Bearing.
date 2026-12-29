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
 * characters by a ToUnicode CMap stream. Each font carries its own CMap and
 * the same code means different characters in different fonts, so decoding
 * follows the `Tf` operator: every operand is read through the font that
 * was actually selected when it was drawn. Bytes that map to nothing
 * printable are left out rather than guessed at.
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

/** A font selection (`/F2 24 Tf`) or a shown-text operand (`(a) Tj`, `<62> Tj`, `[(a)<62>] TJ`). */
const FONT_OR_OPERAND =
  /\/(\S+)\s+[\d.]+\s+Tf|\((?:\\.|[^\\()])*\)\s*(?:Tj|'|")|<[0-9A-Fa-f\s]+>\s*(?:Tj|'|")|\[(?:[^\]]*)\]\s*TJ/g;

interface PdfObjects {
  /** Object bodies without their streams, by object number (object streams expanded). */
  dicts: Map<number, string>;
  /** Decoded stream text by object number (ToUnicode CMaps live here). */
  streamsByObj: Map<number, string>;
  /** Every decoded stream that could be page content, in file order. */
  contentStreams: string[];
}

/**
 * The file's objects, once: dictionaries by number, decoded streams by
 * number, and the stream texts worth scanning for shown text. Object
 * streams are expanded into the dictionary map — modern producers put
 * page and font dictionaries there, and a font's identity (which is what
 * selects its CMap) is exactly what would otherwise be invisible.
 */
function collectObjects(raw: string): PdfObjects {
  const dicts = new Map<number, string>();
  const streamsByObj = new Map<number, string>();
  const contentStreams: string[] = [];

  for (const m of raw.matchAll(/(\d+)\s+\d+\s+obj\b([\s\S]*?)endobj/g)) {
    const num = Number(m[1]);
    const body = m[2];
    const stream = body.match(/stream\r?\n([\s\S]*?)endstream/);
    if (!stream) {
      dicts.set(num, body);
      continue;
    }
    const dict = body.slice(0, stream.index);
    dicts.set(num, dict);
    const decoded = decodeStream(stream[1]);
    if (decoded) streamsByObj.set(num, decoded);
    if (dict.includes("/ObjStm")) {
      if (decoded) addObjStmObjects(dict, decoded, dicts);
    } else if (!dict.includes("/XRef") && decoded) {
      contentStreams.push(decoded);
    }
  }

  return { dicts, streamsByObj, contentStreams };
}

/** The objects packed inside an object stream, added to the dictionary map. */
function addObjStmObjects(
  dict: string,
  decoded: string,
  dicts: Map<number, string>
): void {
  const n = Number(dict.match(/\/N\s+(\d+)/)?.[1] ?? 0);
  const first = Number(dict.match(/\/First\s+(\d+)/)?.[1] ?? 0);
  if (!n || !first || decoded.length < first) return;

  const header = decoded
    .slice(0, first)
    .trim()
    .split(/\s+/)
    .map(Number)
    .filter((v) => Number.isFinite(v));
  for (let i = 0; i + 1 < header.length && i / 2 < n; i += 2) {
    const start = first + header[i + 1];
    const end = i + 3 < header.length ? first + header[i + 3] : decoded.length;
    if (start < first || start > decoded.length) continue;
    dicts.set(header[i], decoded.slice(start, Math.max(start, end)));
  }
}

/**
 * Font name → its ToUnicode CMap, or null for a font that has none (a
 * simple font, whose bytes are already characters). Names come from every
 * `/Font << … >>` resource dictionary in the file, object streams
 * included; the first definition of a name wins.
 */
function fontCMaps(
  objs: PdfObjects
): Map<string, Map<number, string> | null> {
  const fontObjByName = new Map<string, number>();
  for (const body of objs.dicts.values()) {
    for (const block of body.matchAll(/\/Font\s*<<([\s\S]*?)>>/g)) {
      for (const f of block[1].matchAll(/\/(\S+)\s+(\d+)\s+\d+\s+R/g)) {
        if (!fontObjByName.has(f[1])) fontObjByName.set(f[1], Number(f[2]));
      }
    }
  }

  const fonts = new Map<string, Map<number, string> | null>();
  for (const [name, objNum] of fontObjByName) {
    const dict = objs.dicts.get(objNum) ?? "";
    const ref = dict.match(/\/ToUnicode\s+(\d+)\s+\d+\s+R/);
    const text = ref ? objs.streamsByObj.get(Number(ref[1])) : undefined;
    if (!text) {
      fonts.set(name, null);
      continue;
    }
    const cmap = new Map<number, string>();
    parseToUnicodeCMap(text, cmap);
    fonts.set(name, cmap.size > 0 ? cmap : null);
  }
  return fonts;
}

type FontState =
  | { known: true; cmap: Map<number, string> | null }
  | { known: false };

export async function extractPdfText(buffer: Buffer): Promise<string> {
  const raw = buffer.toString("latin1");
  const objs = collectObjects(raw);
  const fonts = fontCMaps(objs);
  const pool = new Set(
    [...fonts.values()].filter((m): m is Map<number, string> => m !== null)
  );
  // CMaps no font dictionary pointed at (resources structured some way the
  // scan above did not follow) still belong in the fallback pool: when the
  // current font is unknown, only a near-total coverage match may claim
  // the bytes, so an extra candidate map can rescue text but not invent it.
  for (const text of objs.streamsByObj.values()) {
    if (!/beginbfchar|beginbfrange/.test(text)) continue;
    const cmap = new Map<number, string>();
    parseToUnicodeCMap(text, cmap);
    if (cmap.size > 0) pool.add(cmap);
  }
  const allCMaps = [...pool];

  const pieces: string[] = [];
  for (const content of objs.contentStreams) {
    const chunk = extractTextFrom(content, fonts, allCMaps);
    if (chunk.trim()) pieces.push(chunk.trim());
  }

  // Fall back to any uncompressed camera-ready text.
  if (pieces.length === 0) {
    const chunk = extractTextFrom(raw, fonts, allCMaps);
    if (chunk.trim()) pieces.push(chunk.trim());
  }

  return tidy(pieces.join("\n\n"));
}

/**
 * One content stream (or the raw file, as a fallback) as plain text:
 * operands in order, each decoded through the font the latest `Tf`
 * selected. Before any `Tf`, and for fonts whose resources could not be
 * found, decoding falls back to the best CMap in the file — strictly
 * gated, below.
 */
function extractTextFrom(
  content: string,
  fonts: Map<string, Map<number, string> | null>,
  allCMaps: Map<number, string>[]
): string {
  let font: FontState = { known: false };
  let out = "";

  for (const m of content.matchAll(FONT_OR_OPERAND)) {
    if (m[1] !== undefined) {
      font = fonts.has(m[1])
        ? { known: true, cmap: fonts.get(m[1]) ?? null }
        : { known: false };
      continue;
    }
    out += decodeOperand(m[0], font, allCMaps);
    out += " ";
  }
  return out;
}

/** One shown-text operand: its literal and hex strings in order. */
function decodeOperand(
  chunk: string,
  font: FontState,
  allCMaps: Map<number, string>[]
): string {
  let out = "";
  for (const m of chunk.matchAll(/\((?:\\.|[^\\()])*\)|<([0-9A-Fa-f\s]*)>/g)) {
    out += m[0].startsWith("(")
      ? decodePart(literalBytes(m[0]), true, font, allCMaps)
      : decodePart(hexBytes(m[1] ?? ""), false, font, allCMaps);
  }
  return out;
}

/**
 * Bytes to text under the current font.
 *
 * Known font with a CMap: decode through it — codes that mostly map are
 * read, the rest left out. Known font without one (a simple font): bytes
 * are characters already — literals pass through, hex passes only when
 * every byte is printable. Unknown font (resources not found): the best
 * CMap in the file may claim the bytes, but only at near-total coverage;
 * otherwise the simple-font rules apply.
 */
function decodePart(
  bytes: number[],
  isLiteral: boolean,
  font: FontState,
  allCMaps: Map<number, string>[]
): string {
  if (font.known) {
    if (font.cmap) return decodeWithCmap(bytes, font.cmap) ?? "";
    return simpleFontText(bytes, isLiteral) ?? "";
  }
  const best = bestCmapDecode(bytes, allCMaps);
  if (best !== null) return best;
  return simpleFontText(bytes, isLiteral) ?? "";
}

/** Simple-font bytes: literals trusted as-is, hex only when printable. */
function simpleFontText(bytes: number[], isLiteral: boolean): string | null {
  if (isLiteral) return latin1(bytes);
  return bytes.every(
    (b) => b === 0x09 || b === 0x0a || b === 0x0d || (b >= 0x20 && b <= 0x7e)
  )
    ? latin1(bytes)
    : null;
}

/** A known CMap's reading of these bytes; needs at least half the codes to map. */
function decodeWithCmap(
  bytes: number[],
  cmap: Map<number, string>
): string | null {
  const two = decodeCodes(bytes, 2, cmap);
  if (two && two.mapped / two.total >= 0.5) return two.text;
  const one = decodeCodes(bytes, 1, cmap);
  if (one && one.mapped / one.total >= 0.5) return one.text;
  return null;
}

/**
 * The best CMap reading among all fonts in the file, for when the current
 * font could not be identified. Only a near-total match counts — a wrong
 * font's map can cover a code range completely while meaning something
 * else, so coverage must be effectively total and the result readable.
 */
function bestCmapDecode(
  bytes: number[],
  allCMaps: Map<number, string>[]
): string | null {
  let best: { text: string; coverage: number; readable: number } | null = null;
  for (const cmap of allCMaps) {
    for (const width of [2, 1] as const) {
      const attempt = decodeCodes(bytes, width, cmap);
      if (!attempt || attempt.total === 0) continue;
      const coverage = attempt.mapped / attempt.total;
      if (coverage < 0.9) continue;
      const readable = readableShare(attempt.text);
      if (
        !best ||
        coverage > best.coverage ||
        (coverage === best.coverage && readable > best.readable)
      ) {
        best = { text: attempt.text, coverage, readable };
      }
    }
  }
  return best ? best.text : null;
}

function readableShare(text: string): number {
  if (!text) return 0;
  let ok = 0;
  for (const ch of text) {
    if (/[A-Za-z0-9 ,.;:!?'"()\-–—/]/.test(ch)) ok += 1;
  }
  return ok / text.length;
}

/** Fixed-width codes through a CMap, with how many actually mapped. */
function decodeCodes(
  bytes: number[],
  width: 1 | 2,
  cmap: Map<number, string>
): { text: string; mapped: number; total: number } | null {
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
  return { text: out, mapped, total: bytes.length / width };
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

  // Stored uncompressed, or with /FlateDecode but no zlib header. A stream
  // that is nearly all printable characters is text of some kind — page
  // content, a ToUnicode CMap, or packed object dictionaries — and each of
  // those is read by its own parser downstream. Binary streams (images,
  // embedded files) fall below the threshold and are dropped.
  const text = data.toString("latin1");
  let printable = 0;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code === 0x09 || code === 0x0a || code === 0x0d || (code >= 0x20 && code <= 0x7e)) {
      printable += 1;
    }
  }
  return text.length > 0 && printable / text.length >= 0.9 ? text : "";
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
