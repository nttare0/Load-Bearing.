import { test } from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import { extractDocxText } from "../lib/extract";

const CRC_TABLE = (() => {
  const table: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table.push(c >>> 0);
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** A minimal valid ZIP package: local headers, central directory, EOCD. */
function makeZip(entries: { name: string; data: Buffer; method: 0 | 8 }[]): Buffer {
  const parts: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const name = Buffer.from(entry.name, "utf8");
    const stored = entry.method === 8 ? deflateRawSync(entry.data) : entry.data;
    const crc = crc32(entry.data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6); // flags
    local.writeUInt16LE(entry.method, 8);
    local.writeUInt16LE(0, 10); // time
    local.writeUInt16LE(0, 12); // date
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(stored.length, 18);
    local.writeUInt32LE(entry.data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28); // extra length
    parts.push(local, name, stored);

    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0);
    cen.writeUInt16LE(20, 4);
    cen.writeUInt16LE(20, 6);
    cen.writeUInt16LE(0, 8);
    cen.writeUInt16LE(entry.method, 10);
    cen.writeUInt16LE(0, 12);
    cen.writeUInt16LE(0, 14);
    cen.writeUInt32LE(crc, 16);
    cen.writeUInt32LE(stored.length, 20);
    cen.writeUInt32LE(entry.data.length, 24);
    cen.writeUInt16LE(name.length, 28);
    // extra/comment/disk/internal/external stay 0…
    cen.writeUInt32LE(offset, 42);
    central.push(cen, name);

    offset += local.length + name.length + stored.length;
  }

  const cdStart = offset;
  const cd = Buffer.concat(central);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cd.length, 12);
  eocd.writeUInt32LE(cdStart, 16);

  return Buffer.concat([...parts, cd, eocd]);
}

const xml = (body: string) =>
  Buffer.from(
    `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`,
    "utf8"
  );
const para = (inner: string) => `<w:p><w:r>${inner}</w:r></w:p>`;
const t = (text: string) => `<w:t>${text}</w:t>`;

test("a real (deflated) docx package extracts its paragraphs", async () => {
  const docx = makeZip([
    {
      name: "[Content_Types].xml",
      data: Buffer.from("<?xml version=\"1.0\"?><Types/>", "utf8"),
      method: 8,
    },
    {
      name: "word/document.xml",
      data: xml(
        para(`${t("Hello from a real docx")}<w:r><w:tab/></w:r>${t("after tab &amp; entity &#169;")}`) +
          para(t("Second paragraph"))
      ),
      method: 8,
    },
  ]);
  assert.equal(
    await extractDocxText(docx),
    "Hello from a real docx after tab & entity ©\n\nSecond paragraph"
  );
});

test("a stored (uncompressed) docx part also extracts", async () => {
  const docx = makeZip([
    { name: "word/document.xml", data: xml(para(t("Stored entry text"))), method: 0 },
  ]);
  assert.equal(await extractDocxText(docx), "Stored entry text");
});

test("headers are read after the document body", async () => {
  const docx = makeZip([
    { name: "word/header1.xml", data: xml(para(t("Header text"))), method: 8 },
    { name: "word/document.xml", data: xml(para(t("Body text"))), method: 8 },
  ]);
  assert.equal(await extractDocxText(docx), "Body text\n\nHeader text");
});

test("hex numeric entities and line breaks are honoured", async () => {
  const docx = makeZip([
    {
      name: "word/document.xml",
      data: xml(para(`${t("it&#x2019;s a break")}<w:r><w:br/></w:r>${t("next line")}`)),
      method: 8,
    },
  ]);
  assert.equal(await extractDocxText(docx), "it’s a break\nnext line");
});

test("bytes that are not a ZIP package read as empty, not as garbage", async () => {
  assert.equal(await extractDocxText(Buffer.from("not a docx at all", "latin1")), "");
});
