import { LIMITS, TARGETS } from "./limits";
import { t } from "./strings";
import { animationOverhead, framePayload, muxAnimatedWebp } from "./webp";

export class TooDetailedError extends Error {
  constructor() {
    super(t.create.tooDetailed);
  }
}

/** Whether this browser can encode WebP pictures at all (Safari cannot). */
export function canEncodeWebp(): boolean {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 2;
    return canvas.toDataURL("image/webp").startsWith("data:image/webp");
  } catch {
    return false;
  }
}

const MAX_QUALITY = 0.9; // 1.0 switches Chromium to lossless, which is far too large
const MIN_QUALITY = 0.03;
/** Below this the picture is visibly blocky; the app tells the user so. */
export const LOW_QUALITY = 0.2;

export type EncodeOptions = {
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
};

export type EncodedSticker = { bytes: Uint8Array; quality: number };

/**
 * Turns pictures into one Animated WebP of at most 500 KB, at the best quality that fits.
 * It first measures a few pictures to estimate the right quality, then encodes all of them, and lowers the quality
 * again only if the real file still comes out too large.
 */
export async function encodeSticker(frames: ImageBitmap[], frameMs: number, { onProgress, signal }: EncodeOptions = {}): Promise<EncodedSticker> {
  const side = LIMITS.stickerSide;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = side;
  const ctx = canvas.getContext("2d", { alpha: false })!;

  const encode = async (frame: ImageBitmap, quality: number): Promise<Uint8Array> => {
    signal?.throwIfAborted();
    ctx.drawImage(frame, 0, 0, side, side);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
    if (!blob || blob.type !== "image/webp") throw new Error(t.create.noWebp);
    return framePayload(new Uint8Array(await blob.arrayBuffer()));
  };
  const padded = (n: number) => n + (n & 1);

  const count = frames.length;
  const budget = TARGETS.stickerBytes - animationOverhead(count);
  const step = Math.max(1, Math.ceil(count / 10));
  const sample = frames.filter((_, i) => i % step === 0);
  const passes = 6;
  const total = sample.length * passes + count;
  let done = 0;
  const tick = () => onProgress?.(Math.min(++done, total), total);

  const estimate = async (quality: number) => {
    let bytes = 0;
    for (const frame of sample) {
      bytes += padded((await encode(frame, quality)).length);
      tick();
    }
    return (bytes * count) / sample.length;
  };

  let quality = MAX_QUALITY;
  if ((await estimate(MAX_QUALITY)) > budget) {
    let low = MIN_QUALITY;
    let high = MAX_QUALITY;
    let found = false;
    quality = MIN_QUALITY;
    for (let i = 1; i < passes - 1; i++) {
      const middle = (low + high) / 2;
      if ((await estimate(middle)) <= budget * 0.97) {
        quality = middle;
        low = middle;
        found = true;
      } else {
        high = middle;
      }
    }
    // Nothing fitted: if even the lowest quality is clearly too large, say so now instead of encoding everything first.
    if (!found && (await estimate(MIN_QUALITY)) > budget * 1.1) throw new TooDetailedError();
  } else {
    done = sample.length * passes;
  }

  for (let attempt = 0; attempt < 6; attempt++) {
    const payloads: Uint8Array[] = [];
    let bytes = animationOverhead(count);
    for (const frame of frames) {
      const payload = await encode(frame, quality);
      payloads.push(payload);
      bytes += padded(payload.length);
      if (attempt === 0) tick();
    }
    if (bytes <= TARGETS.stickerBytes) return { bytes: muxAnimatedWebp(payloads, { width: side, height: side, frameMs }), quality };
    if (quality <= MIN_QUALITY) break;
    quality = Math.max(MIN_QUALITY, quality * Math.min(0.9, (TARGETS.stickerBytes / bytes) ** 1.3));
  }
  throw new TooDetailedError();
}

/** A 96 × 96 PNG of the sticker's first picture, used as the pack's icon in WhatsApp. */
export async function trayIcon(sticker: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(sticker);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = LIMITS.traySide;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, LIMITS.traySide, LIMITS.traySide);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error(t.create.noIcon);
  return blob;
}
