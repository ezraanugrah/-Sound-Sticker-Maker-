import { LIMITS } from "./limits";

/** One sticker of the pack as WhatsApp receives it: one of the owner's stickers, or an empty one that only fills a place. */
export type PackEntry<S> = { sticker: S } | { blank: number };

/**
 * WhatsApp refuses a pack of fewer than 3 stickers (its own rule: STICKER_SIZE_MIN = 3 in StickerPackValidator.java).
 * The project owner asked to be able to send any number ("harusnya 1 atau 2 saja bisa", 17 Dec 2026). Up to 1.2.0 the
 * places left were filled with copies of the owner's own stickers, so one sticker showed up three times in WhatsApp;
 * on 18 Dec 2026 the owner asked for just the one ("jangan langsung menjadi 3 stiker cukup 1"). So the places left are
 * now filled with blank stickers, fully see-through: [A] goes as A + 2 blanks, [A, B] as A B + 1 blank. Nothing is
 * added to the owner's collection. A pack of 3 or more is sent as it is.
 */
export function fillPack<S>(stickers: readonly S[], min: number = LIMITS.stickersMin): PackEntry<S>[] {
  const entries: PackEntry<S>[] = stickers.map((sticker) => ({ sticker }));
  if (stickers.length === 0 || stickers.length >= min) return entries;
  return [...entries, ...Array.from({ length: min - stickers.length }, (_, index) => ({ blank: index + 1 }))];
}

/** The file names one of the owner's stickers is stored under for WhatsApp. */
export function entryFileNames(id: string): { image: string; sound: string } {
  return { image: `${id}.webp`, sound: `${id}.opus` };
}

/** The file name of blank sticker number [n]. Sticker ids start with "st_", so it never meets one of theirs. */
export const blankFileName = (n: number) => `blank-${n}.webp`;

/** What WhatsApp is told about a blank sticker: it needs at least one emoji for every sticker. */
export const BLANK_EMOJI = "\u2b1c";

/** The identifier WhatsApp knows a category by now. */
export const currentIdentifier = (pack: { id: string; waId?: string }) => pack.waId ?? pack.id;

/**
 * Which identifier an export hands WhatsApp, and which one it takes the place of.
 *
 * WhatsApp re-reads a pack it already has only when it decides to, so new stickers could take a long time to show up
 * there. The project owner asked on 18 Dec 2026 that a category can always be exported and arrives at once ("selalu
 * bisa ekspor ke whatsApp", "jangan nunggu di perbaharui"). So a category WhatsApp already has goes in as a fresh
 * pack under the next identifier: WhatsApp shows its add screen right away, with the newest stickers. Once WhatsApp
 * has added it, the old identifier is no longer served. A category WhatsApp does not have (or may not have) keeps its
 * identifier.
 */
export function exportIdentifier(pack: { id: string; waId?: string }, inWhatsApp: boolean | null): { identifier: string; replaces: string | null } {
  const current = currentIdentifier(pack);
  if (inWhatsApp !== true) return { identifier: current, replaces: null };
  const counted = current.startsWith(`${pack.id}.`) ? Number(current.slice(pack.id.length + 1)) : NaN;
  const next = Number.isInteger(counted) && counted >= 2 ? counted + 1 : 2;
  return { identifier: `${pack.id}.${next}`, replaces: current };
}
