import { LIMITS } from "./limits";
import { readAnimatedWebp } from "./webp";
import { readOggOpus } from "./ogg";

export type StickerFacts = { bytes: number; width: number; height: number; frames: number; durationMs: number; minFrameMs: number };
export type SoundFacts = { bytes: number; durationMs: number; channels: number };
export type Check<T> = { facts: T | null; problems: string[] };

const kb = (n: number) => `${Math.ceil(n / 1024)} KB`;

/** Checks a sticker file against WhatsApp's rules. An empty problem list means it is allowed in a pack. */
export function checkSticker(bytes: Uint8Array): Check<StickerFacts> {
  const info = readAnimatedWebp(bytes);
  if (!info) return { facts: null, problems: ["The file is not an Animated WebP."] };
  const problems: string[] = [];
  const side = LIMITS.stickerSide;
  if (info.width !== side || info.height !== side) problems.push(`The picture is ${info.width} × ${info.height}; it must be ${side} × ${side}.`);
  if (bytes.length > LIMITS.stickerMaxBytes) problems.push(`The sticker is ${kb(bytes.length)}; the limit is ${kb(LIMITS.stickerMaxBytes)}.`);
  if (info.frames <= 1) problems.push("The sticker does not move.");
  if (info.minFrameMs < LIMITS.frameMinMs) problems.push(`A frame lasts ${info.minFrameMs} ms; the minimum is ${LIMITS.frameMinMs} ms.`);
  if (info.totalMs > LIMITS.animationMaxMs) problems.push(`The animation lasts ${(info.totalMs / 1000).toFixed(1)} s; the limit is ${LIMITS.animationMaxMs / 1000} s.`);
  return {
    facts: { bytes: bytes.length, width: info.width, height: info.height, frames: info.frames, durationMs: info.totalMs, minFrameMs: info.minFrameMs },
    problems,
  };
}

/** Checks a sticker sound against WhatsApp's rules for .opus files. */
export function checkSound(bytes: Uint8Array): Check<SoundFacts> {
  const info = readOggOpus(bytes);
  if (!info) return { facts: null, problems: ["The sound is not an Ogg Opus file."] };
  const problems: string[] = [];
  if (bytes.length > LIMITS.soundMaxBytes) problems.push(`The sound is ${kb(bytes.length)}; the limit is ${kb(LIMITS.soundMaxBytes)}.`);
  if (info.durationMs > LIMITS.soundMaxMs) problems.push(`The sound lasts ${(info.durationMs / 1000).toFixed(1)} s; the limit is ${LIMITS.soundMaxMs / 1000} s.`);
  if (info.gaps > 0) problems.push("The sound file has gaps in its timestamps.");
  if (info.badChecksums > 0) problems.push("The sound file is damaged.");
  return { facts: { bytes: bytes.length, durationMs: info.durationMs, channels: info.channels }, problems };
}

/** Whether a WhatsApp version string is new enough to read sticker sounds. */
export function isWhatsAppNewEnough(version: string | null | undefined): boolean {
  const have = (version ?? "").split(".").map((p) => parseInt(p, 10) || 0);
  const need = LIMITS.whatsappMinVersion.split(".").map(Number);
  for (let i = 0; i < need.length; i++) {
    const h = have[i] ?? 0;
    if (h !== need[i]) return h > need[i]!;
  }
  return true;
}
