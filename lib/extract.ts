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
 * `<48656C6C> Tj`, and CID fonts whose bytes are glyph codes mapped to
 * characters by a ToUnicode CMap stream. Each font carries its own CMap and
 * the same code means different characters in different fonts, so decoding
 * follows the `Tf` operator: every operand is read through the font that
 * was actually selected when it was drawn. A font name that different pages
 * define differently is ambiguous and is treated as unknown rather than
 * guessed. Simple fonts may carry an `/Encoding` with `/Differences`
 * remapping codes to glyph names; those are honoured where the name
 * resolves and the code is dropped where it does not. Bytes that map to
 * nothing printable are left out rather than guessed at.
 */

/**
 * How many pages a PDF has, read from its page tree, or null when the file does
 * not say. The root of the tree carries the total in /Count; if that is hidden
 * (inside a compressed object stream), the page objects themselves are counted.
 * Null rather than a guess: a wrong count is a confident lie.
 */
export function pdfPageCount(buffer: Buffer): number | null {
  const raw = buffer.toString("latin1");
  // Object streams expanded: the page tree of a modern file often lives
  // there, invisible to a raw scan.
  const objs = collectObjects(raw);

  let fromTree = 0;
  for (const dict of objs.dicts.values()) {
    if (!/\/Type\s*\/Pages\b/.test(dict)) continue;
    const count = dict.match(/\/Count\s+(\d+)/);
    if (count) fromTree = Math.max(fromTree, Number(count[1]));
  }
  if (fromTree > 0) return fromTree;

  let leaves = 0;
  for (const dict of objs.dicts.values()) {
    if (/\/Type\s*\/Page(?![A-Za-z])/.test(dict)) leaves += 1;
  }
  if (leaves > 0) return leaves;

  // Objects the collector could not see (no `obj … endobj` shape): the raw
  // scan is all there is.
  for (const match of raw.matchAll(/\/Type\s*\/Pages\b[^>]*?\/Count\s+(\d+)/g)) {
    fromTree = Math.max(fromTree, Number(match[1]));
  }
  for (const match of raw.matchAll(/\/Count\s+(\d+)[^>]*?\/Type\s*\/Pages\b/g)) {
    fromTree = Math.max(fromTree, Number(match[1]));
  }
  if (fromTree > 0) return fromTree;
  const rawLeaves = raw.match(/\/Type\s*\/Page(?![A-Za-z])/g)?.length ?? 0;
  return rawLeaves > 0 ? rawLeaves : null;
}

interface PdfObjects {
  /** Object bodies without their streams, by object number (object streams expanded). */
  dicts: Map<number, string>;
  /** Decoded stream text by object number (ToUnicode CMaps live here). */
  streamsByObj: Map<number, string>;
  /** Every decoded stream that could be page content, in file order. */
  contentStreams: { obj: number; text: string }[];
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
  const contentStreams: { obj: number; text: string }[] = [];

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
    const decoded = decodeStream(dict, stream[1]);
    if (decoded) streamsByObj.set(num, decoded);
    if (dict.includes("/ObjStm")) {
      if (decoded) addObjStmObjects(dict, decoded, dicts);
    } else if (!dict.includes("/XRef") && decoded && !isNonContentDict(dict)) {
      contentStreams.push({ obj: num, text: decoded });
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

/** How one font's bytes become characters. Null: a plain simple font. */
type FontDecoder =
  | { type: "cmap"; map: Map<number, string> }
  | { type: "bytes"; table: Map<number, string> };

type FontState =
  | { known: true; decoder: FontDecoder | null }
  | { known: false };

/**
 * Font name → how to decode it, from every `/Font << … >>` resource
 * dictionary in the file, object streams included. A name defined more
 * than one way (different pages reusing `/F2` for different fonts) is
 * left out entirely: decoding it through either definition would be a
 * confident guess on the pages that meant the other one.
 */
function fontCMaps(
  objs: PdfObjects
): Map<string, FontDecoder | null> {
  const byName = new Map<
    string,
    { identity: string; decoder: FontDecoder | null }[]
  >();
  const record = (
    name: string,
    identity: string,
    decoder: FontDecoder | null
  ) => {
    const list = byName.get(name) ?? [];
    list.push({ identity, decoder });
    byName.set(name, list);
  };

  for (const body of objs.dicts.values()) {
    for (const inner of fontBlockInners(body)) {
      for (const entry of fontEntries(inner)) {
        if (entry.refObj !== undefined) {
          const dict = objs.dicts.get(entry.refObj) ?? "";
          record(entry.name, `o${entry.refObj}`, decoderFromFontDict(dict, objs));
        } else {
          record(entry.name, `i:${entry.inline}`, decoderFromFontDict(entry.inline ?? "", objs));
        }
      }
    }
  }

  const fonts = new Map<string, FontDecoder | null>();
  for (const [name, list] of byName) {
    if (new Set(list.map((e) => e.identity)).size === 1) {
      fonts.set(name, list[0].decoder);
    }
  }
  return fonts;
}

/** The inner text of every `/Font << … >>` block in a dictionary, nesting-aware. */
function fontBlockInners(body: string): string[] {
  const out: string[] = [];
  let idx = 0;
  for (;;) {
    const m = /\/Font\s*<</.exec(body.slice(idx));
    if (!m) return out;
    const start = idx + m.index + m[0].length - 2;
    const { inner, end } = scanDictAt(body, start);
    out.push(inner);
    idx = end;
  }
}

/** One dictionary starting at `<<`: its inner text and where it ends. */
function scanDictAt(
  text: string,
  start: number
): { inner: string; end: number } {
  let depth = 0;
  let i = start;
  while (i < text.length) {
    if (text.startsWith("<<", i)) {
      depth += 1;
      i += 2;
      continue;
    }
    if (text.startsWith(">>", i)) {
      depth -= 1;
      i += 2;
      if (depth === 0) return { inner: text.slice(start + 2, i - 2), end: i };
      continue;
    }
    const c = text[i];
    if (c === "(") {
      let d = 0;
      while (i < text.length) {
        const ch = text[i];
        if (ch === "\\") {
          i += 2;
          continue;
        }
        if (ch === "(") d += 1;
        else if (ch === ")") {
          d -= 1;
          if (d === 0) {
            i += 1;
            break;
          }
        }
        i += 1;
      }
      continue;
    }
    if (c === "%") {
      while (i < text.length && text[i] !== "\n" && text[i] !== "\r") i += 1;
      continue;
    }
    if (c === "<") {
      i += 1;
      while (i < text.length && text[i] !== ">") i += 1;
      if (i < text.length) i += 1;
      continue;
    }
    i += 1;
  }
  return { inner: text.slice(start + 2), end: i };
}

interface FontEntry {
  name: string;
  refObj?: number;
  /** The inline dictionary, `<< … >>` included, when the font is defined inline. */
  inline?: string;
}

/** The `/Name value` entries inside a `/Font << … >>` block. */
function fontEntries(inner: string): FontEntry[] {
  const out: FontEntry[] = [];
  let i = 0;
  const isWs = (c: string) => /\s/.test(c);
  const isDelim = (c: string) => "()<>[]{}/%".includes(c);
  const skipWs = () => {
    while (i < inner.length && isWs(inner[i])) i += 1;
  };

  while (i < inner.length) {
    if (inner[i] !== "/") {
      i += 1;
      continue;
    }
    const nameStart = ++i;
    while (i < inner.length && !isWs(inner[i]) && !isDelim(inner[i])) i += 1;
    const name = inner.slice(nameStart, i);
    skipWs();
    if (inner.startsWith("<<", i)) {
      const start = i;
      const { end } = scanDictAt(inner, start);
      out.push({ name, inline: inner.slice(start, end) });
      i = end;
      continue;
    }
    const ref = /^(\d+)\s+\d+\s+R/.exec(inner.slice(i));
    if (ref) {
      out.push({ name, refObj: Number(ref[1]) });
      i += ref[0].length;
      continue;
    }
    // Some other value: skip the token so its innards are not mistaken
    // for further entries.
    while (i < inner.length && !isWs(inner[i]) && !isDelim(inner[i])) i += 1;
  }
  return out;
}

/** A font dictionary's decoding: its ToUnicode CMap, else its /Differences. */
function decoderFromFontDict(
  dict: string,
  objs: PdfObjects
): FontDecoder | null {
  const fromCMapIn = (d: string): FontDecoder | null => {
    const ref = d.match(/\/ToUnicode\s+(\d+)\s+\d+\s+R/);
    if (!ref) return null;
    const text = objs.streamsByObj.get(Number(ref[1]));
    if (!text) return null;
    const map = new Map<number, string>();
    parseToUnicodeCMap(text, map);
    return map.size > 0 ? { type: "cmap", map } : null;
  };

  const direct = fromCMapIn(dict);
  if (direct) return direct;

  // A few producers put /ToUnicode on the descendant font instead.
  const descRef = dict.match(/\/DescendantFonts\s*\[\s*(\d+)\s+\d+\s+R/);
  if (descRef) {
    const viaDescendant = fromCMapIn(objs.dicts.get(Number(descRef[1])) ?? "");
    if (viaDescendant) return viaDescendant;
  }

  let diffText = extractDifferences(dict);
  if (!diffText) {
    const encRef = dict.match(/\/Encoding\s+(\d+)\s+\d+\s+R/);
    if (encRef) {
      diffText = extractDifferences(objs.dicts.get(Number(encRef[1])) ?? "");
    }
  }
  if (!diffText) return null;

  const table = winAnsiTable();
  applyDifferences(diffText, table);
  return { type: "bytes", table };
}

/** The inside of a `/Differences [ … ]` array, or null when there is none. */
function extractDifferences(text: string): string | null {
  const at = text.indexOf("/Differences");
  if (at < 0) return null;
  const open = text.indexOf("[", at);
  if (open < 0) return null;
  const close = text.indexOf("]", open);
  return close < 0 ? null : text.slice(open + 1, close);
}

function applyDifferences(inner: string, table: Map<number, string>): void {
  let cur: number | null = null;
  for (const m of inner.matchAll(/\/(\S+)|(-?\d+)/g)) {
    if (m[2] !== undefined) {
      cur = Number(m[2]);
      continue;
    }
    if (cur === null) continue;
    const ch = glyphNameToText(m[1]);
    if (ch === null) table.delete(cur);
    else table.set(cur, ch);
    cur += 1;
  }
}

/** WinAnsi (CP1252) specials in the 0x80–0x9F range; unlisted slots have no character. */
const WINANSI_HIGH: Record<number, string> = {
  0x80: "€", 0x82: "‚", 0x83: "ƒ", 0x84: "„", 0x85: "…", 0x86: "†",
  0x87: "‡", 0x88: "ˆ", 0x89: "‰", 0x8a: "Š", 0x8b: "‹", 0x8c: "Œ",
  0x8e: "Ž", 0x91: "‘", 0x92: "’", 0x93: "“", 0x94: "”", 0x95: "•",
  0x96: "–", 0x97: "—", 0x98: "˜", 0x99: "™", 0x9a: "š", 0x9b: "›",
  0x9c: "œ", 0x9e: "ž", 0x9f: "Ÿ",
};

function winAnsiTable(): Map<number, string> {
  const table = new Map<number, string>();
  for (let b = 0x20; b <= 0x7e; b++) table.set(b, String.fromCharCode(b));
  for (const [code, ch] of Object.entries(WINANSI_HIGH)) {
    table.set(Number(code), ch);
  }
  for (let b = 0xa0; b <= 0xff; b++) table.set(b, String.fromCharCode(b));
  return table;
}

/** The common Adobe glyph names. Anything else resolves by pattern or not at all. */
const GLYPH_NAMES: Record<string, string> = {
  space: " ", exclam: "!", quotedbl: '"', numbersign: "#", dollar: "$",
  percent: "%", ampersand: "&", quotesingle: "'", parenleft: "(",
  parenright: ")", asterisk: "*", plus: "+", comma: ",", hyphen: "-",
  minus: "-", period: ".", slash: "/", zero: "0", one: "1", two: "2",
  three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8",
  nine: "9", colon: ":", semicolon: ";", less: "<", equal: "=", greater: ">",
  question: "?", at: "@", bracketleft: "[", backslash: "\\", bracketright: "]",
  asciicircum: "^", underscore: "_", grave: "`", braceleft: "{", bar: "|",
  braceright: "}", asciitilde: "~", bullet: "•", endash: "–", emdash: "—",
  quoteleft: "‘", quoteright: "’", quotedblleft: "“", quotedblright: "”",
  quotesinglbase: "‚", quotedblbase: "„", ellipsis: "…", dagger: "†",
  daggerdbl: "‡", perthousand: "‰", guilsinglleft: "‹", guilsinglright: "›",
  guillemotleft: "«", guillemotright: "»", Euro: "€", sterling: "£",
  yen: "¥", cent: "¢", currency: "¤", copyright: "©", registered: "®",
  trademark: "™", degree: "°", plusminus: "±", multiply: "×", divide: "÷",
  fraction: "⁄", onesuperior: "¹", twosuperior: "²", threesuperior: "³",
  onehalf: "½", onequarter: "¼", threequarters: "¾", ordfeminine: "ª",
  ordmasculine: "º", exclamdown: "¡", questiondown: "¿", AE: "Æ", ae: "æ",
  OE: "Œ", oe: "œ", Scaron: "Š", scaron: "š", Zcaron: "Ž", zcaron: "ž",
  Ydieresis: "Ÿ", ydieresis: "ÿ", Thorn: "Þ", thorn: "þ", Eth: "Ð",
  eth: "ð", germandbls: "ß", dotlessi: "ı", Lslash: "Ł", lslash: "ł",
  Oslash: "Ø", oslash: "ø", Aring: "Å", aring: "å", Ccedilla: "Ç",
  ccedilla: "ç", Ntilde: "Ñ", ntilde: "ñ",
};

/**
 * A glyph name to its character: `/A`, `/uni0042`, `/u20AC`, ligatures
 * joined with `_`, suffixes after `.` ignored, or a common name from the
 * table above. Null when the name says nothing we can honour — the code
 * is then dropped rather than decoded to whatever byte it happened to be.
 */
function glyphNameToText(raw: string): string | null {
  const base = raw.split(".")[0];
  if (base.includes("_")) {
    let out = "";
    for (const part of base.split("_")) {
      const ch = glyphNameToText(part);
      if (ch === null) return null;
      out += ch;
    }
    return out;
  }
  if (base.length === 1) return base;
  if (/^uni[0-9A-Fa-f]{4}([0-9A-Fa-f]{4})*$/.test(base)) {
    let out = "";
    for (let i = 3; i + 4 <= base.length; i += 4) {
      out += String.fromCodePoint(parseInt(base.slice(i, i + 4), 16));
    }
    return out;
  }
  if (/^u[0-9A-Fa-f]{4,6}$/.test(base)) {
    return String.fromCodePoint(parseInt(base.slice(1), 16));
  }
  return GLYPH_NAMES[base] ?? null;
}


/** Streams that are never page content: images, font programs, embedded files, metadata. */
function isNonContentDict(dict: string): boolean {
  return (
    /\/Subtype\s*\/(Image|XML)\b/.test(dict) ||
    /\/Type\s*\/EmbeddedFile\b/.test(dict) ||
    /\/FontFile[23]?\b/.test(dict) ||
    /\/Length1\s+\d+/.test(dict)
  );
}

interface OrderedStream {
  obj: number;
  text: string;
  /** The page's own font map, or null to use the file-wide one. */
  fonts: Map<string, FontDecoder | null> | null;
}

/**
 * Page content streams in document order, each with the fonts its page
 * actually declared. File order is not document order — producers number
 * objects as they please — and a resource name means what the page that
 * uses it says it means, so both the ordering and the font map come from
 * walking the page tree from the catalog.
 */
function pageOrderedStreams(objs: PdfObjects): OrderedStream[] {
  const catalog = [...objs.dicts.values()].find((d) =>
    /\/Type\s*\/Catalog\b/.test(d)
  );
  const rootRef = catalog?.match(/\/Pages\s+(\d+)\s+\d+\s+R/)?.[1];
  if (rootRef === undefined) return [];

  const textByObj = new Map(objs.contentStreams.map((c) => [c.obj, c.text]));
  const out: OrderedStream[] = [];
  const visited = new Set<number>();

  const walk = (num: number): void => {
    if (visited.has(num)) return;
    visited.add(num);
    const dict = objs.dicts.get(num);
    if (!dict) return;
    const kids = refsInArray(dict, "/Kids");
    if (kids.length > 0) {
      kids.forEach(walk);
      return;
    }
    // A leaf with /Contents (a /Type /Page may omit /Type entirely).
    let fonts: Map<string, FontDecoder | null> | null | undefined;
    for (const obj of contentsRefs(dict)) {
      const text = textByObj.get(obj);
      if (text === undefined) continue;
      if (fonts === undefined) fonts = fontsForPage(dict, objs);
      out.push({ obj, text, fonts });
    }
  };

  walk(Number(rootRef));
  return out;
}

/** The indirect references inside a `/Key [ … ]` array in a dictionary. */
function refsInArray(dict: string, key: string): number[] {
  const m = dict.match(new RegExp(`${key}\\s*\\[([^\\]]*)\\]`));
  if (!m) return [];
  return [...m[1].matchAll(/(\d+)\s+\d+\s+R/g)].map((g) => Number(g[1]));
}

function contentsRefs(dict: string): number[] {
  const m = dict.match(/\/Contents\s*(\[([^\]]*)\]|(\d+)\s+\d+\s+R)/);
  if (!m) return [];
  if (m[3] !== undefined) return [Number(m[3])];
  return [...m[2].matchAll(/(\d+)\s+\d+\s+R/g)].map((g) => Number(g[1]));
}

/**
 * The font map a page's resources declare, following inheritance: a page
 * without /Resources uses its parent's. Null when no resources declare
 * fonts at all — the caller then falls back to the file-wide map.
 */
function fontsForPage(
  pageDict: string,
  objs: PdfObjects
): Map<string, FontDecoder | null> | null {
  let cur: string | undefined = pageDict;
  const seen = new Set<number>();
  while (cur) {
    const res = resourcesOf(cur, objs);
    if (res !== null) return fontMapFromResources(res, objs);
    const parent = cur.match(/\/Parent\s+(\d+)\s+\d+\s+R/)?.[1];
    if (parent === undefined || seen.has(Number(parent))) return null;
    seen.add(Number(parent));
    cur = objs.dicts.get(Number(parent));
  }
  return null;
}

/** A dictionary's /Resources value as text: inline dictionary or the object it references. */
function resourcesOf(dict: string, objs: PdfObjects): string | null {
  const m = /\/Resources\s*/.exec(dict);
  if (!m) return null;
  const valueStart = m.index + m[0].length;
  if (dict.startsWith("<<", valueStart)) {
    return scanDictAt(dict, valueStart).inner;
  }
  const ref = /^(\d+)\s+\d+\s+R/.exec(dict.slice(valueStart));
  return ref ? (objs.dicts.get(Number(ref[1])) ?? null) : null;
}

/** Resource-dictionary text → font name → decoder. */
function fontMapFromResources(
  resText: string,
  objs: PdfObjects
): Map<string, FontDecoder | null> | null {
  let blockInner: string | undefined;
  const refMatch = resText.match(/\/Font\s+(\d+)\s+\d+\s+R/);
  if (refMatch) {
    const fontDictText = objs.dicts.get(Number(refMatch[1])) ?? "";
    const open = fontDictText.indexOf("<<");
    blockInner =
      open >= 0 ? scanDictAt(fontDictText, open).inner : fontDictText;
  } else {
    blockInner = fontBlockInners(resText)[0];
  }
  if (blockInner === undefined) return null;

  const map = new Map<string, FontDecoder | null>();
  for (const entry of fontEntries(blockInner)) {
    if (map.has(entry.name)) continue;
    const dict =
      entry.refObj !== undefined
        ? (objs.dicts.get(entry.refObj) ?? "")
        : (entry.inline ?? "");
    map.set(entry.name, decoderFromFontDict(dict, objs));
  }
  return map.size > 0 ? map : null;
}

export async function extractPdfText(buffer: Buffer): Promise<string> {
  const raw = buffer.toString("latin1");
  const objs = collectObjects(raw);
  const fonts = fontCMaps(objs);
  const pool = new Set(
    [...fonts.values()]
      .filter((d): d is Extract<FontDecoder, { type: "cmap" }> => d?.type === "cmap")
      .map((d) => d.map)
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
  const pageStreams = pageOrderedStreams(objs);
  const usedObjs = new Set(pageStreams.map((s) => s.obj));
  for (const stream of pageStreams) {
    const chunk = extractTextFrom(stream.text, stream.fonts ?? fonts, allCMaps);
    if (chunk.trim()) pieces.push(chunk.trim());
  }
  // Anything that is not a page's own content (form XObjects and the like)
  // still carries text worth having; it goes after the pages.
  for (const content of objs.contentStreams) {
    if (usedObjs.has(content.obj)) continue;
    const chunk = extractTextFrom(content.text, fonts, allCMaps);
    if (chunk.trim()) pieces.push(chunk.trim());
  }

  // Fall back to any uncompressed camera-ready text.
  if (pieces.length === 0) {
    const chunk = extractTextFrom(raw, fonts, allCMaps);
    if (chunk.trim()) pieces.push(chunk.trim());
  }

  return tidy(pieces.join("\n\n"));
}

type Tok =
  | { t: "name"; v: string }
  | { t: "word"; v: string }
  | { t: "num"; v: string }
  | { t: "str"; bytes: number[]; literal: boolean }
  | { t: "arr"; items: Tok[] }
  | { t: "dict"; raw: string };

/**
 * A content stream as tokens. A scanner rather than regexes, because the
 * things regexes get wrong here are ordinary text: balanced parentheses
 * in literal strings (`(see figure (3))`), a `]` inside a TJ array's
 * literal, and `Tj`-looking text inside comments are all common, and a
 * regex either loses the operand or invents one.
 */
function tokenize(content: string): Tok[] {
  let i = 0;
  const n = content.length;
  const isWs = (c: string) =>
    c === " " || c === "\t" || c === "\n" || c === "\r" || c === "\f" || c === "\0";
  const isDelim = (c: string) => "()<>[]{}/%".includes(c);

  const skipWsComments = () => {
    while (i < n) {
      const c = content[i];
      if (isWs(c)) {
        i += 1;
        continue;
      }
      if (c === "%") {
        while (i < n && content[i] !== "\n" && content[i] !== "\r") i += 1;
        continue;
      }
      return;
    }
  };

  const readLiteral = (): Tok => {
    const start = i;
    let depth = 0;
    while (i < n) {
      const c = content[i];
      if (c === "\\") {
        i += 2;
        continue;
      }
      if (c === "(") depth += 1;
      else if (c === ")") {
        depth -= 1;
        i += 1;
        if (depth === 0) break;
        continue;
      }
      i += 1;
    }
    return { t: "str", bytes: literalBytes(content.slice(start, i)), literal: true };
  };

  const readDict = (): Tok => {
    const start = i;
    let depth = 0;
    while (i < n) {
      if (content.startsWith("<<", i)) {
        depth += 1;
        i += 2;
        continue;
      }
      if (content.startsWith(">>", i)) {
        depth -= 1;
        i += 2;
        if (depth === 0) break;
        continue;
      }
      const c = content[i];
      if (c === "(") {
        readLiteral();
        continue;
      }
      if (c === "%") {
        skipWsComments();
        continue;
      }
      if (c === "<") {
        i += 1;
        while (i < n && content[i] !== ">") i += 1;
        if (i < n) i += 1;
        continue;
      }
      i += 1;
    }
    return { t: "dict", raw: content.slice(start, i) };
  };

  const readWord = (): Tok => {
    const start = i;
    while (i < n && !isWs(content[i]) && !isDelim(content[i])) i += 1;
    if (i === start) i += 1; // a stray delimiter: consume it so we always advance
    const v = content.slice(start, i);
    // Numbers and the boolean/null keywords are operands, not operators:
    // treating `24` as an operator would clear the stack before `Tf` reads it.
    return /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(v) ||
      v === "true" ||
      v === "false" ||
      v === "null"
      ? { t: "num", v }
      : { t: "word", v };
  };

  const readToken = (): Tok => {
    skipWsComments();
    const c = content[i];
    if (c === "(") return readLiteral();
    if (c === "<") return content[i + 1] === "<" ? readDict() : readHex();
    if (c === "[") return readArray();
    if (c === "/") {
      const start = ++i;
      while (i < n && !isWs(content[i]) && !isDelim(content[i])) i += 1;
      return { t: "name", v: content.slice(start, i) };
    }
    return readWord();
  };

  const readHex = (): Tok => {
    i += 1;
    const start = i;
    while (i < n && content[i] !== ">") i += 1;
    const inner = content.slice(start, i);
    if (i < n) i += 1;
    return { t: "str", bytes: hexBytes(inner), literal: false };
  };

  const readArray = (): Tok => {
    i += 1;
    const items: Tok[] = [];
    for (;;) {
      skipWsComments();
      if (i >= n) break;
      if (content[i] === "]") {
        i += 1;
        break;
      }
      items.push(readToken());
    }
    return { t: "arr", items };
  };

  const out: Tok[] = [];
  for (;;) {
    skipWsComments();
    if (i >= n) return out;
    if (content[i] === "]") {
      i += 1;
      continue;
    }
    out.push(readToken());
  }
}

type Marked =
  | { kind: "other" }
  | { kind: "artifact" }
  | { kind: "actual"; text: string };

/**
 * One content stream (or the raw file, as a fallback) as plain text:
 * operands in order, each decoded through the font the latest `Tf`
 * selected (`BT` resets it — a page that never selects a font has no
 * known font, not the previous page's). Marked content is honoured:
 * `/Artifact` material (running headers, page furniture) is left out,
 * and `/ActualText` replaces the glyphs it wraps, which is where some
 * producers put the only faithful reading of a subset font.
 */
function extractTextFrom(
  content: string,
  fonts: Map<string, FontDecoder | null>,
  allCMaps: Map<number, string>[]
): string {
  let font: FontState = { known: false };
  let out = "";
  const stack: Tok[] = [];
  const marked: Marked[] = [];
  const suppressed = () => marked.some((m) => m.kind !== "other");
  const lastOf = <K extends Tok["t"]>(kind: K) => {
    for (let j = stack.length - 1; j >= 0; j--) {
      if (stack[j].t === kind) return stack[j] as Extract<Tok, { t: K }>;
    }
    return undefined;
  };

  for (const tok of tokenize(content)) {
    if (tok.t !== "word") {
      stack.push(tok);
      continue;
    }
    const op = tok.v;
    if (op === "Tf") {
      const name = lastOf("name");
      font =
        name && fonts.has(name.v)
          ? { known: true, decoder: fonts.get(name.v) ?? null }
          : { known: false };
    } else if (op === "BT") {
      font = { known: false };
    } else if (op === "BDC") {
      const tag = lastOf("name");
      const dict = lastOf("dict");
      if (tag?.v === "Artifact") {
        marked.push({ kind: "artifact" });
      } else {
        const text = dict ? actualTextOf(dict.raw) : undefined;
        marked.push(text !== undefined ? { kind: "actual", text } : { kind: "other" });
      }
    } else if (op === "BMC") {
      marked.push({ kind: "other" });
    } else if (op === "EMC") {
      const m = marked.pop();
      if (m?.kind === "actual" && !suppressed()) out += `${m.text} `;
    } else if (!suppressed()) {
      if (op === "Tj" || op === "'" || op === '"') {
        const s = lastOf("str");
        if (s) out += `${decodePart(s.bytes, font, allCMaps)} `;
      } else if (op === "TJ") {
        const a = lastOf("arr");
        if (a) {
          for (const item of a.items) {
            if (item.t === "str") out += decodePart(item.bytes, font, allCMaps);
          }
          out += " ";
        }
      }
    }
    stack.length = 0;
  }
  return out;
}

/** The `/ActualText` of a marked-content dictionary, as a PDF text string. */
function actualTextOf(dictRaw: string): string | undefined {
  const inner = dictRaw.startsWith("<<") && dictRaw.endsWith(">>")
    ? dictRaw.slice(2, -2)
    : dictRaw;
  const toks = tokenize(inner);
  for (let j = 0; j + 1 < toks.length; j++) {
    const name = toks[j];
    const str = toks[j + 1];
    if (name.t === "name" && name.v === "ActualText" && str.t === "str") {
      return pdfTextString(str.bytes);
    }
  }
  return undefined;
}

/** A PDF text string's bytes: UTF-16BE when it carries the FEFF mark, else Latin-1. */
function pdfTextString(bytes: number[]): string {
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let out = "";
    for (let j = 2; j + 1 < bytes.length; j += 2) {
      out += String.fromCharCode(bytes[j] * 256 + bytes[j + 1]);
    }
    return out;
  }
  return latin1(bytes);
}

/**
 * Bytes to text under the current font.
 *
 * Known font with a CMap: decode through it — codes that mostly map are
 * read, the rest left out. Known font with a byte table (/Differences):
 * decode through the table. Known plain font: bytes are characters in
 * WinAnsi, gated below. Unknown font (resources not found, or a name
 * defined differently on different pages): the best CMap in the file may
 * claim the bytes, but only at near-total coverage; otherwise the plain
 * rules apply.
 */
function decodePart(
  bytes: number[],
  font: FontState,
  allCMaps: Map<number, string>[]
): string {
  if (font.known) {
    const decoder = font.decoder;
    if (decoder?.type === "cmap") {
      return decodeWithCmap(bytes, decoder.map) ?? "";
    }
    if (decoder?.type === "bytes") {
      return bytes.map((b) => decoder.table.get(b) ?? "").join("");
    }
    return simpleFontText(bytes) ?? "";
  }
  const best = bestCmapDecode(bytes, allCMaps);
  if (best !== null) return best;
  return simpleFontText(bytes) ?? "";
}

/**
 * Plain-font bytes as WinAnsi text — but only when they look like text.
 * Control bytes (other than tab/newline) in a shown string mean these
 * bytes are glyph codes for some font we have no map for, and passing
 * them through would hand the model a string of invisible garbage that
 * still counts as "text". Such an operand is dropped instead.
 */
function simpleFontText(bytes: number[]): string | null {
  for (const b of bytes) {
    if (b === 0x7f || (b < 0x20 && b !== 0x09 && b !== 0x0a && b !== 0x0d)) {
      return null;
    }
  }
  let out = "";
  for (const b of bytes) {
    if (b >= 0x80 && b <= 0x9f) {
      out += WINANSI_HIGH[b] ?? "";
    } else {
      out += String.fromCharCode(b);
    }
  }
  return out;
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
    if (/[A-Za-z0-9 ,.;:!?'\"()\-–—/]/.test(ch)) ok += 1;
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

interface StreamParms {
  predictor: number;
  columns: number;
  colors: number;
  bpc: number;
  earlyChange: number;
}

/** A stream dictionary's /Filter list, normalised; null when it declares none. */
function streamFilters(dict: string): string[] | null {
  const m = dict.match(/\/Filter\s*(\[[^\]]*\]|\/\S+)/);
  if (!m) return null;
  return [...m[1].matchAll(/\/([A-Za-z0-9]+)/g)].map((x) => {
    switch (x[1]) {
      case "FlateDecode":
      case "Fl":
        return "flate";
      case "ASCII85Decode":
      case "A85":
        return "a85";
      case "ASCIIHexDecode":
      case "AHx":
        return "hex";
      case "RunLengthDecode":
      case "RL":
        return "rl";
      case "LZWDecode":
      case "LZW":
        return "lzw";
      default:
        return `other:${x[1]}`;
    }
  });
}

/** The first /DecodeParms dictionary's numbers, with spec defaults. */
function streamParms(dict: string): StreamParms {
  const seg =
    dict.match(/\/(?:DecodeParms|DP)\s*(\[[^\]]*\]|<<[\s\S]*?>>)/)?.[1] ?? "";
  const num = (key: string, dflt: number) => {
    const m = seg.match(new RegExp(`/${key}\\s+(-?\\d+)`));
    return m ? Number(m[1]) : dflt;
  };
  return {
    predictor: num("Predictor", 1),
    columns: num("Columns", 1),
    colors: num("Colors", 1),
    bpc: num("BitsPerComponent", 8),
    earlyChange: num("EarlyChange", 1),
  };
}

function applyStreamFilter(
  kind: string,
  data: Buffer,
  parms: StreamParms
): Buffer {
  switch (kind) {
    case "flate": {
      const out = inflateEither(data);
      return parms.predictor > 1 ? undoPredictor(out, parms) : out;
    }
    case "lzw": {
      const out = lzwDecode(data, parms.earlyChange);
      return parms.predictor > 1 ? undoPredictor(out, parms) : out;
    }
    case "a85": {
      const decoded = ascii85Decode(data.toString("latin1"));
      if (!decoded) throw new Error("ascii85");
      return decoded;
    }
    case "hex": {
      const decoded = asciiHexDecode(data.toString("latin1"));
      if (!decoded) throw new Error("asciihex");
      return decoded;
    }
    case "rl":
      return runLengthDecode(data);
    default:
      throw new Error(`unsupported filter ${kind}`);
  }
}

function inflateEither(data: Buffer): Buffer {
  for (const inflate of [inflateSync, inflateRawSync]) {
    try {
      return inflate(data);
    } catch {
      // try the next one
    }
  }
  throw new Error("inflate failed");
}

/**
 * Undo a predictor: TIFF horizontal differencing (2), or PNG row filters
 * (10–15, one filter-type byte per row). Without this, a predicted stream
 * inflates to bytes that are *almost* the content — close enough to look
 * like text and wrong everywhere.
 */
function undoPredictor(data: Buffer, parms: StreamParms): Buffer {
  const rowSize = Math.ceil((parms.columns * parms.colors * parms.bpc) / 8);
  const bpp = Math.max(1, Math.ceil((parms.colors * parms.bpc) / 8));
  if (rowSize <= 0) return data;

  if (parms.predictor === 2) {
    const out = Buffer.from(data);
    for (let start = 0; start < out.length; start += rowSize) {
      const end = Math.min(start + rowSize, out.length);
      for (let idx = start + parms.colors; idx < end; idx++) {
        out[idx] = (out[idx] + out[idx - parms.colors]) & 0xff;
      }
    }
    return out;
  }
  if (parms.predictor < 10) return data;

  const paeth = (a: number, b: number, c: number) => {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
  };

  const rows: Buffer[] = [];
  let prev: Buffer | null = null;
  for (let off = 0; off < data.length; off += rowSize + 1) {
    const ft = data[off];
    const row = data.subarray(off + 1, Math.min(off + rowSize + 1, data.length));
    const recon = Buffer.alloc(rowSize);
    for (let j = 0; j < rowSize; j++) {
      const x = j < row.length ? row[j] : 0;
      const a = j >= bpp ? recon[j - bpp] : 0;
      const b = prev ? prev[j] : 0;
      const c = prev && j >= bpp ? prev[j - bpp] : 0;
      let v: number;
      switch (ft) {
        case 0:
          v = x;
          break;
        case 1:
          v = x + a;
          break;
        case 2:
          v = x + b;
          break;
        case 3:
          v = x + ((a + b) >> 1);
          break;
        case 4:
          v = x + paeth(a, b, c);
          break;
        default:
          throw new Error("png filter");
      }
      recon[j] = v & 0xff;
    }
    rows.push(recon);
    prev = recon;
  }
  return Buffer.concat(rows);
}

function runLengthDecode(data: Buffer): Buffer {
  const out: number[] = [];
  let i = 0;
  while (i < data.length) {
    const len = data[i++];
    if (len === 128) break;
    if (len < 128) {
      const count = len + 1;
      for (let k = 0; k < count && i < data.length; k++) out.push(data[i++]);
    } else {
      const count = 257 - len;
      const value = data[i++];
      if (value === undefined) break;
      for (let k = 0; k < count; k++) out.push(value);
    }
  }
  return Buffer.from(out);
}

/**
 * PDF LZW: MSB-first codes, 256 = clear table, 257 = end of data, widths
 * growing 9→12. The width grows after the entry that makes the table
 * reach `2^width − EarlyChange` entries — the decoder lags the encoder
 * by one entry, so this is the point where both sides switch together.
 */
function lzwDecode(data: Buffer, earlyChange: number): Buffer {
  let bitPos = 0;
  const readCode = (len: number): number | null => {
    if (bitPos + len > data.length * 8) return null;
    let code = 0;
    for (let k = 0; k < len; k++) {
      const byte = data[(bitPos + k) >> 3];
      const bit = (byte >> (7 - ((bitPos + k) & 7))) & 1;
      code = (code << 1) | bit;
    }
    bitPos += len;
    return code;
  };
  const freshTable = (): number[][] => {
    const table: number[][] = Array.from({ length: 256 }, (_, b) => [b]);
    table.push([], []); // 256 (clear) and 257 (end) keep indices aligned
    return table;
  };

  let table = freshTable();
  let codeLength = 9;
  let prev: number[] | null = null;
  const out: number[] = [];
  for (;;) {
    const code = readCode(codeLength);
    if (code === null || code === 257) break;
    if (code === 256) {
      table = freshTable();
      codeLength = 9;
      prev = null;
      continue;
    }
    let entry: number[];
    if (code < table.length && table[code].length > 0) {
      entry = table[code];
    } else if (code === table.length && prev) {
      entry = [...prev, prev[0]];
    } else {
      throw new Error("bad lzw code");
    }
    out.push(...entry);
    if (prev) {
      table.push([...prev, entry[0]]);
      if (codeLength < 12 && table.length >= (1 << codeLength) - earlyChange) {
        codeLength += 1;
      }
    }
    prev = entry;
  }
  return Buffer.from(out);
}

/**
 * Undo a stream's declared filters when it declares them; otherwise guess
 * from the shape of the data, as before. Returns "" if nothing readable.
 */
function decodeStream(dict: string, body: string): string {
  const filters = streamFilters(dict);
  if (filters) {
    try {
      let data: Buffer = Buffer.from(body, "latin1");
      const parms = streamParms(dict);
      for (const filter of filters) data = applyStreamFilter(filter, data, parms);
      return data.toString("latin1");
    } catch {
      // fall through to the guessing path
    }
  }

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
  const entries = zipTextEntries(buffer)
    .filter((e) => /\.xml$/i.test(e.name) && /<w:t[\s>]/.test(e.text))
    // The document first, then headers and footers, then anything else
    // that carries paragraph text. Stable within a rank: central-directory
    // order is the package's own order.
    .sort((a, b) => docxRank(a.name) - docxRank(b.name));

  const pieces: string[] = [];
  for (const entry of entries) pieces.push(...paragraphsOf(entry.text));

  if (pieces.length === 0) {
    // Not a readable ZIP package. The previous reader scanned for
    // PDF-shaped stream markers around deflated parts; keep it as a last
    // resort for anything shaped that way.
    const raw = buffer.toString("latin1");
    const regex = /stream\r?\n?([\s\S]*?)endstream/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(raw)) !== null) {
      try {
        const xml = inflateRawSync(Buffer.from(match[1], "latin1")).toString("utf8");
        if (/<w:t[\s>]/.test(xml)) pieces.push(...paragraphsOf(xml));
      } catch {
        // Not a compressed document part; skip it.
      }
    }
  }

  return tidy(pieces.join("\n\n"));
}

function docxRank(name: string): number {
  if (/^word\/document\.xml$/i.test(name)) return 0;
  if (/^word\/(header|footer)/i.test(name)) return 1;
  return 2;
}

/** One document part as paragraph texts. Tabs and breaks become spaces/newlines. */
function paragraphsOf(xmlRaw: string): string[] {
  const xml = xmlRaw
    .replace(/<w:tab\b[^>]*\/?>/g, "<w:t> </w:t>")
    .replace(/<w:(?:br|cr)\b[^>]*\/?>/g, "<w:t>\n</w:t>");
  const out: string[] = [];
  for (const paragraph of xml.split(/<\/w:p>/)) {
    const texts = Array.from(paragraph.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g)).map((m) =>
      decodeXml(m[1])
    );
    if (texts.length) out.push(texts.join(""));
  }
  return out;
}

/**
 * The text entries of a ZIP package, read through its central directory
 * (the authoritative record of names, sizes and offsets — local headers
 * alone cannot be trusted to carry sizes). Stored and deflated entries;
 * anything else is skipped.
 */
function zipTextEntries(buffer: Buffer): { name: string; text: string }[] {
  const eocd = findEocd(buffer);
  if (eocd < 0) return [];
  const count = buffer.readUInt16LE(eocd + 10);
  let p = buffer.readUInt32LE(eocd + 16);
  const out: { name: string; text: string }[] = [];

  for (let n = 0; n < count; n++) {
    if (p + 46 > buffer.length || buffer.readUInt32LE(p) !== 0x02014b50) break;
    const method = buffer.readUInt16LE(p + 10);
    const compSize = buffer.readUInt32LE(p + 20);
    const nameLen = buffer.readUInt16LE(p + 28);
    const extraLen = buffer.readUInt16LE(p + 30);
    const commentLen = buffer.readUInt16LE(p + 32);
    const localOffset = buffer.readUInt32LE(p + 42);
    const name = buffer.subarray(p + 46, p + 46 + nameLen).toString("utf8");

    if (
      localOffset + 30 <= buffer.length &&
      buffer.readUInt32LE(localOffset) === 0x04034b50
    ) {
      const localNameLen = buffer.readUInt16LE(localOffset + 26);
      const localExtraLen = buffer.readUInt16LE(localOffset + 28);
      const start = localOffset + 30 + localNameLen + localExtraLen;
      const data = buffer.subarray(start, start + compSize);
      try {
        const bytes =
          method === 8 ? inflateRawSync(data) : method === 0 ? Buffer.from(data) : null;
        if (bytes) out.push({ name, text: bytes.toString("utf8") });
      } catch {
        // Unreadable entry; skip it rather than fail the whole file.
      }
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  return out;
}

/** Offset of the End Of Central Directory record, scanning back from the end. */
function findEocd(buffer: Buffer): number {
  const min = Math.max(0, buffer.length - 22 - 65536);
  for (let i = buffer.length - 22; i >= min; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) return i;
  }
  return -1;
}

function decodeXml(text: string): string {
  const fromCodePoint = (_m: string, code: string, radix?: number) => {
    const n = parseInt(code, radix ?? 10);
    return Number.isFinite(n) && n >= 0 && n <= 0x10ffff
      ? String.fromCodePoint(n)
      : "";
  };
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (m, code: string) => fromCodePoint(m, code, 16))
    .replace(/&#(\d+);/g, (m, code: string) => fromCodePoint(m, code))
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
