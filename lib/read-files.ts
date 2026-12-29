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
  /** Names of files that could not be read as text. */
  failed: string[];
}

interface ExtractReply {
  text?: unknown;
  pages?: unknown;
}

function uploadOne(
  file: File,
  onShare: (share: number) => void
): Promise<ExtractReply> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/extract");
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onShare(event.loaded / event.total);
      }
    };
    xhr.onload = () => {
      try {
        resolve(JSON.parse(xhr.responseText) as ExtractReply);
      } catch {
        resolve({});
      }
    };
    xhr.onerror = () => resolve({});
    const body = new FormData();
    body.append("file", file);
    xhr.send(body);
  });
}

export async function readFiles(
  files: File[],
  onProgress?: (pending: PendingAttachment[]) => void
): Promise<ReadFilesResult> {
  const texts: string[] = [];
  const attached: MessageFile[] = [];
  const failed: string[] = [];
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
      const file = queue[0];
      emit();
      const reply = await uploadOne(file, (share) => {
        pending[0] = {
          ...pending[0],
          share,
          phase: share >= 1 ? "reading" : "uploading",
        };
        emit();
      });
      queue.shift();
      pending.shift();
      emit();

      const text = typeof reply.text === "string" ? reply.text : undefined;
      if (text) {
        texts.push(text);
        attached.push({
          name: file.name,
          size: file.size,
          pages:
            typeof reply.pages === "number" && reply.pages > 0 ? reply.pages : null,
        });
      } else {
        failed.push(file.name);
      }
    }
  } finally {
    onProgress?.([]);
  }
  return { texts, attached, failed };
}
