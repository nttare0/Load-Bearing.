/**
 * PDFs sent to the model as files, not only as extracted text.
 *
 * Every PDF is already read to text on upload, and that text goes into the
 * question. A PDF also goes across as a file, so a provider that reads PDFs
 * natively can see layout, tables, images and scanned pages. Only Anthropic and
 * Gemini do that here; other providers keep the text alone. The file is capped
 * so its base64 form, plus the words, stays under the request body limit.
 */

export type ChatDocument = { name: string; data: string };

/** The largest PDF sent as a file, in bytes. Its base64 form is about a third bigger. */
export const MAX_DOCUMENT_BYTES = 2_500_000;
export const MAX_DOCUMENTS = 2;
const MAX_DOCUMENT_CHARS = 3_400_000;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

export function isPdfFile(file: { type: string; name: string }): boolean {
  return file.type === "application/pdf" || /\.pdf$/i.test(file.name);
}

export function isChatDocument(value: unknown): value is ChatDocument {
  if (typeof value !== "object" || value === null) return false;
  const doc = value as { name?: unknown; data?: unknown };
  return (
    typeof doc.name === "string" &&
    doc.name.length <= 300 &&
    typeof doc.data === "string" &&
    doc.data.length > 0 &&
    doc.data.length <= MAX_DOCUMENT_CHARS &&
    BASE64.test(doc.data)
  );
}

/** Validate documents arriving in a request. */
export function parseChatDocuments(value: unknown): ChatDocument[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_DOCUMENTS) return null;
  if (!value.every(isChatDocument)) return null;
  const total = value.reduce((n, doc) => n + doc.data.length, 0);
  if (total > MAX_DOCUMENT_CHARS) return null;
  return value;
}

/**
 * Read a PDF in the browser as base64. Returns null when the file is too big to
 * send as a file (it is still read as text). Browser only.
 */
export function readPdfForModel(file: File): Promise<ChatDocument | null> {
  if (file.size > MAX_DOCUMENT_BYTES) return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("The PDF could not be read."));
    reader.onload = () => {
      const url = String(reader.result ?? "");
      const data = url.slice(url.indexOf(",") + 1);
      // A file that is not really a PDF is left out rather than sent as one.
      resolve(data.length > 0 && data.length <= MAX_DOCUMENT_CHARS ? { name: file.name, data } : null);
    };
    reader.readAsDataURL(file);
  });
}
