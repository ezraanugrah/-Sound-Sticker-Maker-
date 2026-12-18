import { describe, expect, it } from "vitest";
import { BLANK_EMOJI, blankFileName, entryFileNames, fillPack, currentIdentifier, exportIdentifier, type PackEntry } from "@/lib/packfill";
import { LIMITS } from "@/lib/limits";
import { checkSticker } from "@/lib/validate";
import { blankLossless, blankSticker, readAnimatedWebp } from "@/lib/webp";

const names = (entries: PackEntry<string>[]) => entries.map((entry) => ("blank" in entry ? `blank${entry.blank}` : entry.sticker));

describe("a pack of any size can go to WhatsApp, without copies of the owner's stickers", () => {
  it("sends one sticker with two blank ones, because WhatsApp itself wants 3", () => {
    expect(LIMITS.stickersMin).toBe(3);
    expect(names(fillPack(["A"]))).toEqual(["A", "blank1", "blank2"]);
  });

  it("sends two stickers with one blank one, keeping their order", () => {
    expect(names(fillPack(["A", "B"]))).toEqual(["A", "B", "blank1"]);
  });

  it("never repeats one of the owner's stickers", () => {
    for (const stickers of [["A"], ["A", "B"]]) {
      const own = names(fillPack(stickers)).filter((name) => !name.startsWith("blank"));
      expect(own).toEqual(stickers);
    }
  });

  it("sends 3 or more stickers as they are, without blanks", () => {
    expect(names(fillPack(["A", "B", "C"]))).toEqual(["A", "B", "C"]);
    const thirty = Array.from({ length: 30 }, (_, i) => `S${i}`);
    expect(fillPack(thirty)).toHaveLength(30);
    expect(fillPack(thirty).every((entry) => !("blank" in entry))).toBe(true);
  });

  it("adds nothing to an empty pack", () => {
    expect(fillPack([])).toEqual([]);
  });

  it("gives stickers and blanks file names valid for the Android side, which never meet", () => {
    const safe = /^[A-Za-z0-9_.-]{1,128}$/; // Names.SAFE in android/.../Pack.kt
    const files = [entryFileNames("st_abc123").image, entryFileNames("st_abc123").sound, blankFileName(1), blankFileName(2)];
    expect(files).toEqual(["st_abc123.webp", "st_abc123.opus", "blank-1.webp", "blank-2.webp"]);
    for (const file of files) expect(file).toMatch(safe);
    expect([...BLANK_EMOJI]).toHaveLength(1);
  });
});

describe("blank sticker", () => {
  it("is an animated 512 × 512 WebP that passes WhatsApp's sticker rules", () => {
    const bytes = blankSticker(LIMITS.stickerSide);
    expect(checkSticker(bytes).problems).toEqual([]);
    const info = readAnimatedWebp(bytes)!;
    expect(info.width).toBe(512);
    expect(info.height).toBe(512);
    expect(info.frames).toBe(2);
    expect(bytes.length).toBeLessThan(200);
  });

  it("holds a lossless picture of the full size with transparency", () => {
    const chunk = blankLossless(512);
    expect(String.fromCharCode(...chunk.subarray(0, 4))).toBe("VP8L");
    const data = chunk.subarray(8);
    expect(data[0]).toBe(0x2f);
    // 14 bits width - 1, 14 bits height - 1, 1 bit alpha, 3 bits version: read back from the header.
    const header = data[1]! | (data[2]! << 8) | (data[3]! << 16) | (data[4]! << 24);
    expect((header & 0x3fff) + 1).toBe(512);
    expect(((header >>> 14) & 0x3fff) + 1).toBe(512);
    expect((header >>> 28) & 1).toBe(1);
    expect(header >>> 29).toBe(0);
  });
});

describe("exportIdentifier: a category can always be exported and arrives at once", () => {
  const pack = { id: "pack_abc" };

  it("keeps the identifier of a category WhatsApp does not have", () => {
    expect(exportIdentifier(pack, false)).toEqual({ identifier: "pack_abc", replaces: null });
    expect(exportIdentifier(pack, null)).toEqual({ identifier: "pack_abc", replaces: null });
    expect(exportIdentifier({ ...pack, waId: "pack_abc.4" }, false)).toEqual({ identifier: "pack_abc.4", replaces: null });
  });

  it("sends a category WhatsApp already has as a fresh pack under the next identifier", () => {
    expect(exportIdentifier(pack, true)).toEqual({ identifier: "pack_abc.2", replaces: "pack_abc" });
    expect(exportIdentifier({ ...pack, waId: "pack_abc.2" }, true)).toEqual({ identifier: "pack_abc.3", replaces: "pack_abc.2" });
    expect(exportIdentifier({ ...pack, waId: "pack_abc.9" }, true)).toEqual({ identifier: "pack_abc.10", replaces: "pack_abc.9" });
  });

  it("only makes identifiers WhatsApp and the Android side accept", () => {
    let current: { id: string; waId?: string } = { id: "pack_mj3k2x1a9b8c7d6e5f" };
    for (let i = 0; i < 50; i++) {
      const { identifier } = exportIdentifier(current, true);
      expect(identifier).toMatch(/^[A-Za-z0-9_.-]{1,128}$/);
      expect(identifier).not.toContain("..");
      current = { ...current, waId: identifier };
    }
    expect(currentIdentifier(current)).toBe("pack_mj3k2x1a9b8c7d6e5f.51");
  });
});
