/**
 * Builds the blog cover images from the downloaded source photographs.
 *
 * Run with `node scripts/process-images.cjs`. The sources live in
 * `image-search/` (untracked downloads); the outputs are committed under
 * `public/images/blog/` so the site serves them locally, as the Content
 * Security Policy requires.
 *
 * Each output is a 16:9 crop at 1200x675, encoded as WebP. `position` picks
 * the crop anchor for sources that are taller than 16:9.
 */
const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

const ROOT = path.join(__dirname, "..");
const SOURCE_DIR = path.join(ROOT, "image-search");
const OUT_DIR = path.join(ROOT, "public", "images", "blog");

const WIDTH = 1200;
const HEIGHT = 675;

/** [output name, source file, crop position] */
const JOBS = [
  ["abstract-1", "unsplash-abstract-technology-gradient-ba-1.jpg", "centre"],
  ["abstract-2", "unsplash-abstract-technology-gradient-ba-3.jpg", "centre"],
  ["whiteboard-1", "unsplash-team-collaboration-whiteboard-m-1.jpg", "centre"],
  ["whiteboard-2", "unsplash-team-collaboration-whiteboard-m-3.jpg", "centre"],
  ["code-1", "unsplash-developer-laptop-code-screen-2.jpg", "centre"],
  ["office-1", "unsplash-modern-office-interior-workspac-4.jpg", "centre"],
  ["skyline-1", "unsplash-san-francisco-skyline-city-view-2.jpg", "centre"],
  ["team-1", "unsplash-team-group-photo-colleagues-off-2.jpg", "centre"],
];

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const rows = [];

  for (const [name, source, position] of JOBS) {
    const input = path.join(SOURCE_DIR, source);
    if (!fs.existsSync(input)) throw new Error(`Missing source: ${source}`);

    const before = await sharp(input).metadata();
    const output = path.join(OUT_DIR, `${name}.webp`);

    await sharp(input)
      .resize(WIDTH, HEIGHT, { fit: "cover", position })
      .webp({ quality: 74, effort: 5 })
      .toFile(output);

    const after = await sharp(output).metadata();
    const bytes = fs.statSync(output).size;
    rows.push({
      name,
      source,
      from: `${before.width}x${before.height} ${before.format}`,
      to: `${after.width}x${after.height} ${after.format}`,
      kb: Math.round(bytes / 1024),
    });
  }

  console.table(rows);
  const total = rows.reduce((sum, row) => sum + row.kb, 0);
  console.log(`${rows.length} images, ${total} KB total`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
