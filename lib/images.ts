/**
 * Images in a chat: what the model can be sent, what the browser keeps, and
 * when a message is a request to make a picture.
 *
 * An image travels as base64 with its MIME type, nothing else. The browser
 * shrinks every image before it is sent or kept (`shrinkImage`), so one photo
 * from a phone becomes a few hundred kilobytes: small enough for the request
 * body limit and for browser storage, which is where a chat is kept.
 */

export const CHAT_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
export type ChatImageType = (typeof CHAT_IMAGE_TYPES)[number];

export type ChatImage = { mime: ChatImageType; data: string };

/** Most images one message carries, in either direction. */
export const MAX_IMAGES = 4;
/** Longest side after shrinking, in pixels. */
export const MAX_IMAGE_EDGE = 1024;
/**
 * Base64 characters per image after shrinking (about 750 KB of picture). Four of
 * these fit well inside the request body limit, with room for the words.
 */
const MAX_IMAGE_CHARS = 1_000_000;

const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

export function isChatImageType(value: unknown): value is ChatImageType {
  return typeof value === "string" && (CHAT_IMAGE_TYPES as readonly string[]).includes(value);
}

export function isChatImage(value: unknown): value is ChatImage {
  if (typeof value !== "object" || value === null) return false;
  const image = value as { mime?: unknown; data?: unknown };
  return (
    isChatImageType(image.mime) &&
    typeof image.data === "string" &&
    image.data.length > 0 &&
    image.data.length <= MAX_IMAGE_CHARS &&
    BASE64.test(image.data)
  );
}

/** Validate images arriving in a request or read back from storage. */
export function parseChatImages(value: unknown): ChatImage[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_IMAGES) return null;
  if (!value.every(isChatImage)) return null;
  return value;
}

/** A browser File that can be shown to the model as a picture. */
export function isChatImageFile(file: { type: string }): boolean {
  return isChatImageType(file.type);
}

/**
 * Is this message asking for a picture to be made (or changed)? A plain
 * pattern: a making verb near a picture noun. It decides only whether the
 * image model runs; the answer is still one chat turn either way.
 */
export function wantsImage(question: string): boolean {
  return /\b(generate|create|make|draw|design|render|paint|sketch|produce|illustrate)\b[^.?!]{0,80}\b(image|picture|photo|illustration|logo|drawing|icon|painting|artwork|graphic)s?\b/i.test(
    question
  );
}

/**
 * Shrink an image in the browser: longest side at most `MAX_IMAGE_EDGE`, JPEG
 * out (a transparent PNG is flattened onto white). Browser only.
 */
export async function shrinkImage(file: Blob): Promise<ChatImage> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    return drawShrunk(img, img.naturalWidth, img.naturalHeight);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Shrink a base64 image the model returned, for keeping in the chat. Browser only. */
export async function shrinkBase64(image: ChatImage): Promise<ChatImage> {
  const img = await loadImage(`data:${image.mime};base64,${image.data}`);
  return drawShrunk(img, img.naturalWidth, img.naturalHeight);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("The picture could not be read."));
    img.src = src;
  });
}

function drawShrunk(img: HTMLImageElement, width: number, height: number): ChatImage {
  if (!width || !height) throw new Error("The picture has no size.");
  const scale = Math.min(1, MAX_IMAGE_EDGE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot read the picture.");
  context.fillStyle = "#FFFFFF";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(img, 0, 0, canvas.width, canvas.height);
  // Lower the quality until the picture fits the size cap; a photo is large
  // at high quality, and the model does not need the extra detail.
  for (const quality of [0.85, 0.7, 0.55, 0.4]) {
    const url = canvas.toDataURL("image/jpeg", quality);
    const data = url.slice(url.indexOf(",") + 1);
    if (data.length <= MAX_IMAGE_CHARS) return { mime: "image/jpeg", data };
  }
  throw new Error("The picture is too detailed to send. Try a smaller one.");
}
