import { describe, expect, it } from "vitest";
import { entryFileNames, fillPack } from "@/lib/packfill";
import { LIMITS } from "@/lib/limits";

const names = (entries: { sticker: string; copy: number }[]) => entries.map((entry) => `${entry.sticker}${entry.copy}`);

describe("a pack of any size can go to WhatsApp", () => {
  it("fills one sticker up to WhatsApp's 3 with copies of itself", () => {
    expect(LIMITS.stickersMin).toBe(3);
    expect(names(fillPack(["A"]))).toEqual(["A1", "A2", "A3"]);
  });

  it("fills two stickers up to 3, keeping their order", () => {
    expect(names(fillPack(["A", "B"]))).toEqual(["A1", "B1", "A2"]);
  });

  it("sends 3 or more stickers as they are, without copies", () => {
    expect(names(fillPack(["A", "B", "C"]))).toEqual(["A1", "B1", "C1"]);
    const thirty = Array.from({ length: 30 }, (_, i) => `S${i}`);
    expect(fillPack(thirty)).toHaveLength(30);
    expect(fillPack(thirty).every((entry) => entry.copy === 1)).toBe(true);
  });

  it("adds nothing to an empty pack", () => {
    expect(fillPack([])).toEqual([]);
  });

  it("gives every copy its own file names, valid for the Android side", () => {
    const safe = /^[A-Za-z0-9_.-]{1,128}$/; // Names.SAFE in android/.../Pack.kt
    const files = fillPack(["st_abc123"]).map((entry) => entryFileNames(entry.sticker, entry.copy));
    expect(files).toEqual([
      { image: "st_abc123.webp", sound: "st_abc123.opus" },
      { image: "st_abc123-2.webp", sound: "st_abc123-2.opus" },
      { image: "st_abc123-3.webp", sound: "st_abc123-3.opus" },
    ]);
    for (const file of files) {
      expect(file.image).toMatch(safe);
      expect(file.sound).toMatch(safe);
    }
  });
});
