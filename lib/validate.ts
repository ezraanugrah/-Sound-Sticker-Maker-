import { INPUT, LIMITS } from "./limits";
import { readOggOpus } from "./ogg";
import { t } from "./strings";
import { readAnimatedWebp } from "./webp";

export type StickerFacts = { bytes: number; width: number; height: number; frames: number; durationMs: number; minFrameMs: number };
export type SoundFacts = { bytes: number; durationMs: number; channels: number };
export type Check<T> = { facts: T | null; problems: string[] };

/** Why a video file of [bytes] is not opened, in words for the user; null when it is small enough. */
export function videoFileProblem(bytes: number): string | null {
  return bytes > INPUT.videoMaxBytes ? t.video.tooBig(bytes, INPUT.videoMaxBytes) : null;
}

/** Why a sound file of [bytes] is not opened, in words for the user; null when it is small enough. */
export function soundFileProblem(bytes: number): string | null {
  return bytes > INPUT.soundMaxBytes ? t.sound.tooBig(bytes, INPUT.soundMaxBytes) : null;
}

/** Checks a sticker file against WhatsApp's rules. An empty problem list means it is allowed in a pack. */
export function checkSticker(bytes: Uint8Array): Check<StickerFacts> {
  const info = readAnimatedWebp(bytes);
  if (!info) return { facts: null, problems: [t.rules.notWebp] };
  const problems: string[] = [];
  const side = LIMITS.stickerSide;
  if (info.width !== side || info.height !== side) problems.push(t.rules.wrongSize(info.width, info.height, side));
  if (bytes.length > LIMITS.stickerMaxBytes) problems.push(t.rules.stickerTooBig(bytes.length, LIMITS.stickerMaxBytes));
  if (info.frames <= 1) problems.push(t.rules.still);
  if (info.minFrameMs < LIMITS.frameMinMs) problems.push(t.rules.frameTooShort(info.minFrameMs, LIMITS.frameMinMs));
  if (info.totalMs > LIMITS.animationMaxMs) problems.push(t.rules.animationTooLong(info.totalMs, LIMITS.animationMaxMs));
  return {
    facts: { bytes: bytes.length, width: info.width, height: info.height, frames: info.frames, durationMs: info.totalMs, minFrameMs: info.minFrameMs },
    problems,
  };
}

/** Checks a sticker sound against WhatsApp's rules for .opus files. */
export function checkSound(bytes: Uint8Array): Check<SoundFacts> {
  const info = readOggOpus(bytes);
  if (!info) return { facts: null, problems: [t.rules.notOpus] };
  const problems: string[] = [];
  if (bytes.length > LIMITS.soundMaxBytes) problems.push(t.rules.soundTooBig(bytes.length, LIMITS.soundMaxBytes));
  if (info.durationMs > LIMITS.soundMaxMs) problems.push(t.rules.soundTooLong(info.durationMs, LIMITS.soundMaxMs));
  if (info.gaps > 0) problems.push(t.rules.soundGaps);
  if (info.badChecksums > 0) problems.push(t.rules.soundDamaged);
  return { facts: { bytes: bytes.length, durationMs: info.durationMs, channels: info.channels }, problems };
}

/** Whether a WhatsApp version string is new enough to play sticker sounds. */
export function isWhatsAppNewEnough(version: string | null | undefined): boolean {
  const have = (version ?? "").split(".").map((p) => parseInt(p, 10) || 0);
  const need = LIMITS.whatsappMinVersion.split(".").map(Number);
  for (let i = 0; i < need.length; i++) {
    const h = have[i] ?? 0;
    if (h !== need[i]) return h > need[i]!;
  }
  return true;
}
