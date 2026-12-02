/**
 * Rasterises the site mark into `app/apple-icon.png` (180x180) and
 * `app/favicon.ico` (32x32 and 16x16), from the same drawing as `app/icon.svg`.
 *
 * Run with `node scripts/generate-icons.cjs` after changing the mark.
 *
 * The ICO is written by hand rather than with a library: the format is a
 * 6-byte header, one 16-byte directory entry per image, and the image bytes,
 * and a PNG is a valid image payload inside it.
 */
const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

const APP_DIR = path.join(__dirname, "..", "app");

const INK = "#141413";
const PAPER = "#f7f5f0";
const YELLOW = "#f5c518";

/** The mark, as SVG. `tile` is the rounded square behind the bars. */
function mark(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
  <rect width="100" height="100" rx="22" fill="${INK}"/>
  <rect x="22" y="46" width="20" height="30" rx="5" fill="${PAPER}"/>
  <rect x="58" y="24" width="20" height="52" rx="5" fill="${YELLOW}"/>
</svg>`;
}

function ico(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);

  const entries = [];
  let offset = 6 + 16 * images.length;
  for (const { size, data } of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0); // width (0 means 256)
    entry.writeUInt8(size >= 256 ? 0 : size, 1); // height
    entry.writeUInt8(0, 2); // colours in palette
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // colour planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(data.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += data.length;
  }

  return Buffer.concat([header, ...entries, ...images.map((image) => image.data)]);
}

async function main() {
  const png = (size) => sharp(Buffer.from(mark(size))).png({ compressionLevel: 9 }).toBuffer();

  const apple = await png(180);
  fs.writeFileSync(path.join(APP_DIR, "apple-icon.png"), apple);

  const icoImages = await Promise.all(
    [32, 16].map(async (size) => ({ size, data: await png(size) }))
  );
  const favicon = ico(icoImages);
  fs.writeFileSync(path.join(APP_DIR, "favicon.ico"), favicon);

  for (const [name, bytes] of [
    ["apple-icon.png", apple],
    ["favicon.ico", favicon],
  ]) {
    const meta = name.endsWith(".png") ? await sharp(bytes).metadata() : null;
    console.log(`${name}: ${bytes.length} bytes${meta ? `, ${meta.width}x${meta.height} ${meta.format}` : ""}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
