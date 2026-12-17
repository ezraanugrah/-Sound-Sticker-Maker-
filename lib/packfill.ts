import { LIMITS } from "./limits";

/** One sticker of the pack as WhatsApp receives it: one of the owner's stickers, and which copy of it this is. */
export type PackEntry<S> = { sticker: S; copy: number };

/**
 * WhatsApp refuses a pack of fewer than 3 stickers (its own rule: STICKER_SIZE_MIN = 3 in StickerPackValidator.java).
 * The project owner asked to be able to send any number, so a pack of 1 or 2 is sent with copies of its own stickers
 * until there are 3: [A] becomes A A A, and [A, B] becomes A B A. Copy 1 is the sticker itself; every other copy gets
 * file names of its own. Nothing is added to the owner's collection. A pack of 3 or more is sent as it is.
 */
export function fillPack<S>(stickers: readonly S[], min: number = LIMITS.stickersMin): PackEntry<S>[] {
  if (stickers.length === 0 || stickers.length >= min) return stickers.map((sticker) => ({ sticker, copy: 1 }));
  return Array.from({ length: min }, (_, index) => ({
    sticker: stickers[index % stickers.length]!,
    copy: Math.floor(index / stickers.length) + 1,
  }));
}

/** The file names one entry is stored under for WhatsApp. Copies differ from the original only in their names. */
export function entryFileNames(id: string, copy: number): { image: string; sound: string } {
  const base = copy === 1 ? id : `${id}-${copy}`;
  return { image: `${base}.webp`, sound: `${base}.opus` };
}
