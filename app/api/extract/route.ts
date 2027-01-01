import { extractPdfText, extractDocxText, htmlToText, pdfPageCount } from "@/lib/extract";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BYTES = 2_000_000;
const MAX_CHARS = 24_000;
// PDF text is the only way a long PDF reaches the model once it is over the
// file budget, so it gets a larger cap than other text.
const MAX_PDF_CHARS = 100_000;

/** Cuts text to the cap and says whether anything was removed. */
function capText(text: string, max: number) {
  return { text: text.slice(0, max), truncated: text.length > max };
}

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";

  try {
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File)) {
        return Response.json({ error: "No file in the request." }, { status: 400 });
      }
      if (file.size > MAX_BYTES) {
        return Response.json({ error: "That file is over the 2 MB attachment limit. Paste the key section instead." }, { status: 413 });
      }

      const name = file.name.toLowerCase();
      const buffer = Buffer.from(await file.arrayBuffer());

      if (name.endsWith(".pdf") && isPdfBytes(buffer)) {
        const text = await extractPdfText(buffer);
        if (!text.trim()) {
          return Response.json(
            { error: "That PDF has no selectable text — it may be a scan. Paste the text instead." },
            { status: 422 }
          );
        }
        // pages is null when the file does not say; the card then shows no count.
        return Response.json({ ...capText(text, MAX_PDF_CHARS), pages: pdfPageCount(buffer) });
      }

      if (name.endsWith(".docx")) {
        const text = await extractDocxText(buffer);
        if (!text.trim()) {
          return Response.json(
            {
              error: buffer.subarray(0, 4).equals(Buffer.from("PK\x03\x04", "latin1"))
                ? "That document appears to be empty."
                : "That doesn't look like a Word document.",
            },
            { status: 422 }
          );
        }
        return Response.json(capText(text, MAX_CHARS));
      }

      // Everything else is read as text — but only if it is text. Binary
      // uploads (images above all: the composer previews them happily)
      // used to come back as a 200 full of replacement-character soup,
      // which the model then dutifully tried to read as a document.
      const binary = binaryKindOf(buffer);
      if (binary === "image") {
        return Response.json(
          { error: "Images can't be read here. Attach pictures in the message box instead, or paste the text." },
          { status: 422 }
        );
      }
      if (binary === "binary") {
        return Response.json(
          { error: "That file doesn't look like text. PDFs and DOCX files work best." },
          { status: 422 }
        );
      }
      const text = readTextBytes(buffer);
      if (!text.trim()) {
        return Response.json({ error: "That file appears to be empty." }, { status: 422 });
      }
      return Response.json(capText(text, MAX_CHARS));
    }

    const body = (await request.json()) as { url?: string };
    if (!body.url) return Response.json({ error: "No URL given." }, { status: 400 });

    let target: URL;
    try {
      target = new URL(body.url);
    } catch {
      return Response.json({ error: "That is not a valid URL." }, { status: 400 });
    }
    if (!/^https?:$/.test(target.protocol)) {
      return Response.json({ error: "Only http and https URLs can be read." }, { status: 400 });
    }
    if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.|0\.0\.0\.0)/i.test(target.hostname)) {
      return Response.json({ error: "That host is not allowed." }, { status: 400 });
    }

    const response = await fetch(target, {
      headers: { "User-Agent": "Load-Bearing/1.0 (plan analysis; contact via site)" },
      redirect: "follow",
      signal: AbortSignal.timeout(15_000),
    });

    if (!response.ok) {
      return Response.json({ error: `The page returned ${response.status}.` }, { status: 422 });
    }

    const html = await response.text();
    const text = htmlToText(html).slice(0, MAX_CHARS);
    if (text.trim().length < 80) {
      return Response.json(
        { error: "That page has almost no readable text — it may be rendered by JavaScript." },
        { status: 422 }
      );
    }
    return Response.json({ text, title: extractTitle(html) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return Response.json({ error: `Could not read that input (${message.slice(0, 100)}).` }, { status: 500 });
  }
}

/** The %PDF- signature near the start — the header need not be the very first bytes. */
function isPdfBytes(buffer: Buffer): boolean {
  return buffer.subarray(0, 1024).includes("%PDF-");
}

/** "image" for known picture signatures, "binary" for obvious non-text, else null. */
function binaryKindOf(buffer: Buffer): "image" | "binary" | null {
  const head = buffer.subarray(0, Math.min(buffer.length, 8192));
  if (head.length >= 8 && head[0] === 0x89 && head.toString("latin1", 1, 4) === "PNG") {
    return "image";
  }
  if (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) {
    return "image";
  }
  if (head.toString("latin1", 0, 4) === "GIF8") return "image";
  if (
    head.length >= 12 &&
    head.toString("latin1", 0, 4) === "RIFF" &&
    head.toString("latin1", 8, 12) === "WEBP"
  ) {
    return "image";
  }
  let controls = 0;
  for (const b of head) {
    if (b === 0) return "binary";
    if (b < 0x09 || (b > 0x0d && b < 0x20) || b === 0x7f) controls += 1;
  }
  return head.length > 0 && controls / head.length > 0.02 ? "binary" : null;
}

/** UTF-8 when the bytes are valid UTF-8, else Latin-1 — never replacement-character soup. */
function readTextBytes(buffer: Buffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return buffer.toString("latin1");
  }
}

function extractTitle(html: string): string {
  const match = html.match(/<title[^>]*>([\s\S]{1,200}?)<\/title>/i);
  return match ? match[1].replace(/\s+/g, " ").trim() : "";
}
