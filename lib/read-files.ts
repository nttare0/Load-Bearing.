import type { MessageFile } from "@/lib/workspace";

/**
 * Reads attached files to text through `/api/extract`, reporting what is
 * really happening as it happens.
 *
 * The upload runs over XMLHttpRequest because fetch cannot report upload
 * progress — and progress that is invented would be a lie in exactly the
 * shape the attachment card draws. What the card shows is therefore:
 *
 * - `uploading` with the share of bytes the browser has actually sent;
 * - `reading` once every byte is sent and the server is extracting;
 * - gone from the pending list once the text comes back.
 *
 * Files are read one at a time, in the order they were attached, as they
 * always were. A file that does not come back as text is collected in
 * `failed` (by name) for the caller to report; it is never sent.
 *
 * Stopping is real too: an aborted `signal` cancels the in-flight upload
 * (and any queued behind it) and reports `aborted`, so the caller can
 * drop the send instead of firing it after the person changed their
 * mind. An upload that never answers is timed out at sixty seconds —
 * the extractor's own budget — and lands in `failed` like any other
 * unreadable file, rather than spinning the card forever.
 */

export interface PendingAttachment {
  name: string;
  /** Bytes, from the File itself. */
  size: number;
  phase: "uploading" | "reading";
  /** Share sent while uploading; 1 once reading. */
  share: number;
}

export interface ReadFilesResult {
  texts: string[];
  attached: MessageFile[];
  /**
   * Files that could not be read as text, by name — with the extractor's
   * own reason when it gave one ("too large", "no selectable text"), so
   * the person is told what actually happened to their file.
   */
  failed: { name: string; reason?: string }[];
  /** Files whose text was cut short by the extractor's length cap, by name. */
  truncated: { name: string; kept: number }[];
  /** The person stopped the send; texts collected so far are for nothing. */
  aborted: boolean;
}

interface ExtractReply {
  text?: unknown;
  pages?: unknown;
  truncated?: unknown;
  error?: unknown;
  aborted?: boolean;
}

/** The extractor's own time budget; past it the file counts as unreadable. */
const UPLOAD_TIMEOUT_MS = 60_000;

function uploadOne(
  file: File,
  onShare: (share: number) => void,
  signal?: AbortSignal
): Promise<ExtractReply> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve({ aborted: true });
      return;
    }
    const xhr = new XMLHttpRequest();
    const settle = (reply: ExtractReply) => {
      signal?.removeEventListener("abort", onAbort);
      resolve(reply);
    };
    const onAbort = () => xhr.abort();
    xhr.open("POST", "/api/extract");
    xhr.timeout = UPLOAD_TIMEOUT_MS;
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onShare(event.loaded / event.total);
      }
    };
    xhr.onload = () => {
      try {
        settle(JSON.parse(xhr.responseText) as ExtractReply);
      } catch {
        settle({});
      }
    };
    xhr.onerror = () => settle({ error: "The upload never reached the server." });
    xhr.ontimeout = () => settle({ error: "Reading it timed out." });
    xhr.onabort = () => settle({ aborted: true });
    signal?.addEventListener("abort", onAbort, { once: true });
    const body = new FormData();
    body.append("file", file);
    xhr.send(body);
  });
}

export async function readFiles(
  files: File[],
  onProgress?: (pending: PendingAttachment[]) => void,
  signal?: AbortSignal
): Promise<ReadFilesResult> {
  const texts: string[] = [];
  const attached: MessageFile[] = [];
  const failed: ReadFilesResult["failed"] = [];
  const truncated: ReadFilesResult["truncated"] = [];
  let aborted = false;
  const queue = [...files];
  const pending: PendingAttachment[] = queue.map((file) => ({
    name: file.name,
    size: file.size,
    phase: "uploading",
    share: 0,
  }));
  const emit = () => onProgress?.(pending.map((p) => ({ ...p })));

  try {
    while (queue.length > 0) {
      if (signal?.aborted) {
        aborted = true;
        break;
      }
      const file = queue[0];
      emit();
      const reply = await uploadOne(
        file,
        (share) => {
          pending[0] = {
            ...pending[0],
            share,
            phase: share >= 1 ? "reading" : "uploading",
          };
          emit();
        },
        signal
      );
      queue.shift();
      pending.shift();
      emit();

      if (reply.aborted) {
        aborted = true;
        break;
      }

      const text = typeof reply.text === "string" ? reply.text : undefined;
      if (text) {
        texts.push(text);
        if (reply.truncated === true) {
          truncated.push({ name: file.name, kept: text.length });
        }
        attached.push({
          name: file.name,
          size: file.size,
          pages:
            typeof reply.pages === "number" && reply.pages > 0 ? reply.pages : null,
        });
      } else {
        failed.push({
          name: file.name,
          reason:
            typeof reply.error === "string" && reply.error ? reply.error : undefined,
        });
      }
    }
  } finally {
    onProgress?.([]);
  }
  return { texts, attached, failed, truncated, aborted };
}
