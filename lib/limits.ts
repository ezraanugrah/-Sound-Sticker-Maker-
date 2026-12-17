/**
 * WhatsApp's rules for third-party stickers and sticker sounds, in one place.
 * Source: github.com/WhatsApp/stickers (StickerPackValidator.java and the Sticker Sounds wiki page), read 16 Dec 2026.
 * WhatsApp has changed these numbers before, so nothing else in the app hard-codes them.
 */
export const LIMITS = {
  stickerSide: 512,
  stickerMaxBytes: 500 * 1024,
  frameMinMs: 8,
  animationMaxMs: 10_000,
  soundMaxBytes: 256 * 1024,
  soundMaxMs: 10_000,
  trayMaxBytes: 50 * 1024,
  traySide: 96,
  stickersMin: 3,
  stickersMax: 30,
  textMaxChars: 128,
  emojiMin: 1,
  emojiMax: 3,
  whatsappMinVersion: "2.26.48.10",
} as const;

/**
 * What the app aims for, a little inside the limits, so a rounding difference never gets a pack rejected.
 *
 * One sticker shows up to 10 seconds of the video. Its files still stay a hair under WhatsApp's 10 seconds: the
 * pictures of a full 10-second stretch are each shown a millisecond or so shorter (nothing is dropped), and its sound
 * ends one Opus frame early.
 */
export const TARGETS = {
  stickerBytes: 495_000,
  clipSeconds: 10,
  animationMs: 9_960,
  soundSeconds: 9.98,
  soundBitrate: 48_000,
  sampleRate: 48_000,
} as const;

/**
 * The app's own limit on the video it opens. This is not a WhatsApp rule: it was set by the project owner on
 * 16 Dec 2026. A megabyte here is 1024 × 1024 bytes, so a file a phone lists as "50 MB" always fits.
 */
export const INPUT = {
  videoMaxBytes: 50 * 1024 * 1024,
  /** Set by the project owner on 17 Dec 2026 ("audio juga bebas saja tapi di bawah 50mb saja"); it was 200 MB. */
  soundMaxBytes: 50 * 1024 * 1024,
} as const;

/**
 * The longest part of a video, and of a sound, that goes into stickers. Set by the project owner on 17 Dec 2026:
 * "terserah yang penting tidak lebih dari 50mb dan batas 25 detik saja" (it was 30 seconds). Anything shorter is
 * fine; a longer file can still be chosen, and up to 25 seconds of it picked.
 */
export const CLIP_MAX_SECONDS = 25;

/**
 * WhatsApp refuses a sticker or a sticker sound longer than 10 seconds, so a longer clip cannot be one sticker. The
 * app cuts it into stickers that follow each other, each with its own part of the sound, or makes one sped-up sticker
 * (speedPlan). Three parts cover the 25 seconds; three is also the smallest pack WhatsApp accepts.
 */
export const SERIES = {
  maxParts: Math.ceil(CLIP_MAX_SECONDS / TARGETS.clipSeconds),
} as const;

/**
 * How a clip of [seconds] becomes stickers: one when it fits, otherwise the fewest equal parts that each fit.
 * A part is rounded down to a whole millisecond, so the parts together never reach past the end of the clip.
 */
export function seriesPlan(seconds: number) {
  const parts = Math.min(SERIES.maxParts, Math.max(1, Math.ceil(seconds / TARGETS.clipSeconds - 1e-6)));
  const partSeconds = Math.min(TARGETS.clipSeconds, Math.floor((seconds / parts) * 1000 + 1e-6) / 1000);
  return { parts, partSeconds };
}

/**
 * A clip longer than one sticker may last can instead become ONE sticker that plays the whole clip faster, asked by
 * the project owner on 17 Dec 2026 ("pilihan 1 stiker dengan video yang dipercepat"). The pictures of a full
 * 10-second sticker are spread over the whole clip, so it plays [speed] times faster. The sound is not sped up: it
 * stays at most 10 seconds, WhatsApp's limit for a sticker sound.
 */
export function speedPlan(seconds: number, frameRate: number | "auto") {
  const plan = framePlan(TARGETS.clipSeconds, frameRate);
  return { ...plan, sampleFps: plan.frames / seconds, speed: (seconds * 1000) / (plan.frames * plan.frameMs) };
}

export const FRAME_RATES = [15, 12, 10, 8] as const;

/** Frame rate picked when the user leaves it on Auto: shorter clips can afford smoother motion. */
export function autoFrameRate(seconds: number): number {
  if (seconds <= 3) return 15;
  if (seconds <= 5.5) return 12;
  if (seconds <= 8) return 10;
  return 8;
}

/** How a clip of [seconds] becomes frames: how many, how long each is shown, and at what rate they are taken. */
export function framePlan(seconds: number, frameRate: number | "auto") {
  const fps = frameRate === "auto" ? autoFrameRate(seconds) : frameRate;
  const natural = Math.round(1000 / fps);
  const frames = Math.max(2, Math.floor(Math.min(seconds, TARGETS.clipSeconds) * fps + 1e-6));
  // A stretch at the very limit keeps all its pictures and shows each a touch shorter, so the file never reaches
  // WhatsApp's 10 seconds. Anything up to 9.9 seconds plays at its natural speed.
  const frameMs = frames * natural > TARGETS.animationMs ? Math.floor(TARGETS.animationMs / frames) : natural;
  return { fps, frameMs, frames };
}
