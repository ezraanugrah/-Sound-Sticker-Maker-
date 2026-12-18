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
