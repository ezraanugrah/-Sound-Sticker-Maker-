import { describe, expect, it } from "vitest";
import { fitSound, renderSound, type AudioSource } from "@/lib/audio";
import { CLIP_MAX_SECONDS, framePlan, FRAME_RATES, LIMITS, SERIES, seriesPlan, TARGETS } from "@/lib/limits";
import { t } from "@/lib/strings";
import { videoFileProblem } from "@/lib/validate";

const RATE = TARGETS.sampleRate;

/** A steady tone, so every sample of real sound is easy to tell from silence. */
const tone = (seconds: number, size = 0.5): AudioSource => {
  const samples = new Float32Array(Math.round(seconds * RATE));
  for (let i = 0; i < samples.length; i++) samples[i] = size * Math.sin((2 * Math.PI * 440 * i) / RATE);
  return { name: "tone", duration: seconds, samples };
};
const loudest = (pcm: Float32Array, from = 0, to = pcm.length) => {
  let peak = 0;
  for (let i = from; i < to; i++) peak = Math.max(peak, Math.abs(pcm[i]!));
  return peak;
};

describe("a long clip cut into stickers", () => {
  it("offers up to 25 seconds, as the project owner asked", () => {
    expect(CLIP_MAX_SECONDS).toBe(25);
    expect(SERIES.maxParts).toBe(3);
    expect(seriesPlan(25)).toEqual({ parts: 3, partSeconds: 8.333 });
  });

  it("keeps a clip that fits in one sticker as one sticker", () => {
    for (const seconds of [0.5, 3, 5, 9.8, 9.9, 10]) expect(seriesPlan(seconds)).toEqual({ parts: 1, partSeconds: seconds });
  });

  it("uses the fewest equal parts, each short enough for WhatsApp", () => {
    expect(seriesPlan(19.8)).toEqual({ parts: 2, partSeconds: 9.9 });
    expect(seriesPlan(10.1)).toEqual({ parts: 2, partSeconds: 5.05 });
    expect(seriesPlan(19.9)).toEqual({ parts: 2, partSeconds: 9.95 });
    expect(seriesPlan(20)).toEqual({ parts: 2, partSeconds: 10 });
    expect(seriesPlan(20.1)).toEqual({ parts: 3, partSeconds: 6.7 });
    expect(seriesPlan(29.7)).toEqual({ parts: 3, partSeconds: 9.9 });
  });

  it("never plans a part WhatsApp would refuse, at any length or smoothness", () => {
    for (let tenths = 5; tenths <= CLIP_MAX_SECONDS * 10; tenths++) {
      const seconds = tenths / 10;
      const { parts, partSeconds } = seriesPlan(seconds);
      expect(parts).toBeLessThanOrEqual(SERIES.maxParts);
      expect(partSeconds).toBeLessThanOrEqual(TARGETS.clipSeconds);
      // The parts together stay inside the clip and leave out less than a hundredth of a second of it.
      expect(parts * partSeconds).toBeLessThanOrEqual(seconds + 1e-9);
      expect(seconds - parts * partSeconds).toBeLessThan(0.01);
      for (const rate of ["auto", ...FRAME_RATES] as const) {
        const plan = framePlan(partSeconds, rate);
        // A little inside WhatsApp's 10 seconds, never on it.
        expect(plan.frames * plan.frameMs).toBeLessThanOrEqual(TARGETS.animationMs);
        expect(plan.frameMs).toBeGreaterThanOrEqual(LIMITS.frameMinMs);
      }
    }
  });

  it("keeps every picture of a full 10-second sticker and only shows each a touch shorter", () => {
    expect(framePlan(10, "auto")).toEqual({ fps: 8, frameMs: 124, frames: 80 });
    expect(framePlan(10, 15)).toEqual({ fps: 15, frameMs: 66, frames: 150 });
    // Up to 9.9 seconds nothing changes: pictures are shown for their natural time.
    expect(framePlan(9.9, "auto")).toEqual({ fps: 8, frameMs: 125, frames: 79 });
    expect(framePlan(9.9, 15)).toEqual({ fps: 15, frameMs: 67, frames: 148 });
    expect(TARGETS.animationMs).toBeLessThan(LIMITS.animationMaxMs);
    expect(TARGETS.soundSeconds * 1000).toBeLessThan(LIMITS.soundMaxMs);
  });
});

describe("the sound of each sticker", () => {
  const settings = { start: 0, length: 29.7, delay: 0, volume: 1 };

  it("is cut where the pictures are cut, with nothing lost and nothing repeated", () => {
    const source = tone(40);
    const { parts, partSeconds } = seriesPlan(29.7);
    let total = 0;
    for (let index = 0; index < parts; index++) {
      const pcm = renderSound(source, settings, { offset: index * partSeconds, length: partSeconds });
      expect(pcm.length).toBe(Math.round(partSeconds * RATE));
      expect(pcm.length / RATE).toBeLessThanOrEqual(LIMITS.soundMaxMs / 1000);
      total += pcm.length;
    }
    expect(total).toBe(Math.round(29.7 * RATE));
  });

  it("is equally loud in every sticker of the row", () => {
    // Quiet at first and loud later: levelled part by part, the first sticker would come out much louder than it is.
    const source = tone(30, 0.1);
    for (let i = 20 * RATE; i < source.samples.length; i++) source.samples[i]! *= 8;
    const first = renderSound(source, settings, { offset: 0, length: 9.9 });
    const last = renderSound(source, settings, { offset: 19.8, length: 9.9 });
    expect(loudest(last) / loudest(first)).toBeGreaterThan(7);
    expect(loudest(last)).toBeLessThanOrEqual(1);
  });

  it("starts and ends every part without a click", () => {
    const pcm = renderSound(tone(40), settings, { offset: 9.9, length: 9.9 });
    expect(pcm[0]).toBe(0);
    expect(Math.abs(pcm[pcm.length - 1]!)).toBe(0);
    expect(loudest(pcm, 1000, pcm.length - 1000)).toBeGreaterThan(0.8);
  });

  it("gives a sticker no sound when the sound has already ended", () => {
    const short = { start: 0, length: 12, delay: 0, volume: 1 };
    expect(renderSound(tone(12), short, { offset: 9.9, length: 9.9 }).length).toBe(Math.round(2.1 * RATE));
    expect(renderSound(tone(12), short, { offset: 19.8, length: 9.9 }).length).toBe(0);
  });

  it("keeps the silence before the sound in the right sticker", () => {
    const delayed = { start: 0, length: 15, delay: 12, volume: 1 };
    // The first sticker is all silence, so it gets no sound file at all.
    expect(renderSound(tone(40), delayed, { offset: 0, length: 9.9 }).length).toBe(0);
    const second = renderSound(tone(40), delayed, { offset: 9.9, length: 9.9 });
    const silence = Math.round(2.1 * RATE);
    expect(second.length).toBe(Math.round(9.9 * RATE));
    expect(loudest(second, 0, silence)).toBe(0);
    expect(loudest(second, silence + 1000)).toBeGreaterThan(0.8);
  });

  it("still makes one sticker's sound exactly as before", () => {
    const pcm = renderSound(tone(20), { start: 2, length: 3, delay: 0.5, volume: 1 });
    expect(pcm.length).toBe(Math.round(3.5 * RATE));
    expect(loudest(pcm, 0, Math.round(0.5 * RATE))).toBe(0);
    // One sticker never holds more than 9.98 seconds of sound, however much is asked for.
    expect(renderSound(tone(20), { start: 0, length: 20, delay: 0, volume: 1 }).length).toBe(Math.round(TARGETS.soundSeconds * RATE));
  });
});

describe("the sound follows the clip until the user chooses a length", () => {
  const fresh = { start: 0, length: 40, delay: 0, volume: 1 };

  it("is as long as the clip, for one sticker and for a row of them", () => {
    expect(fitSound(fresh, 40, TARGETS.soundSeconds, 5).length).toBe(5);
    expect(fitSound(fresh, 40, 29.7, 29.7).length).toBe(29.7);
    expect(fitSound(fresh, 40, 19.8, 19.8).length).toBe(19.8);
  });

  it("never runs past the end of the audio or past what the stickers can hold", () => {
    expect(fitSound(fresh, 4.26, TARGETS.soundSeconds, 5).length).toBe(4.2);
    expect(fitSound({ ...fresh, start: 35 }, 40, 29.7, 29.7).length).toBe(5);
    expect(fitSound({ ...fresh, delay: 4 }, 40, 29.7, 29.7).length).toBe(25.7);
    expect(fitSound({ ...fresh, delay: 99 }, 40, 9.9, 5)).toMatchObject({ delay: 9.4, length: 0.5 });
  });

  it("leaves a length the user chose alone, unless it no longer fits", () => {
    expect(fitSound({ ...fresh, length: 3.25 }, 40, 29.7, null).length).toBe(3.25);
    expect(fitSound({ ...fresh, length: 25 }, 40, TARGETS.soundSeconds, null).length).toBe(TARGETS.soundSeconds);
  });
});

describe("the app's sentences", () => {
  /** Every sentence, with made-up numbers and names filled in where a sentence needs them. */
  const sentences = (value: unknown, path = ""): [string, string][] => {
    if (typeof value === "string") return [[path, value]];
    if (typeof value === "function") {
      const args = Array.from({ length: value.length }, (_, i) => (i === 0 ? { bytes: 2048, frames: 3, durationMs: 4000 } : 5 + i));
      // Sentences take numbers, names or a small record; each is tried until one fits.
      for (const attempt of [args, args.map((_, i) => 5 + i), args.map((_, i) => `nama${i}`)]) {
        try {
          const text = (value as (...a: unknown[]) => unknown)(...attempt);
          if (typeof text === "string" && !/undefined|NaN|\[object/.test(text)) return [[path, text]];
        } catch {
          /* wrong kind of value for this sentence: try the next */
        }
      }
      return [[path, ""]];
    }
    return Object.entries(value as object).flatMap(([key, inner]) => sentences(inner, path ? `${path}.${key}` : key));
  };

  it("are all there, and none is left in English", () => {
    const all = sentences(t);
    expect(all.length).toBeGreaterThan(150);
    for (const [path, text] of all) expect(text, path).not.toBe("");
    // Common English words that have no place in an Indonesian sentence. Names (WhatsApp, Sound Sticker Maker,
    // Download, Chrome) and units are fine.
    const english = /\b(the|your|this|that|with|from|cannot|could|choose|create|sticker|stickers|sound|pack|file is|not|and|or|of)\b/i;
    const leftovers = all.filter(([path, text]) => path !== "appName" && english.test(text.replace(/Sound Sticker Maker/g, "")));
    expect(leftovers).toEqual([]);
  });

  it("write numbers the Indonesian way", () => {
    const MB = 1024 * 1024;
    expect(videoFileProblem(50 * MB + 1)).toBe("Video itu 50,1 MB. Batasnya 50 MB: pilih video yang lebih pendek, atau potong dulu.");
    expect(t.video.series(3, 9.9)).toContain("Jadi 3 stiker berurutan, masing-masing 9,9 dtk");
    expect(t.create.summaryMany(3, 9.9)).toBe("3 stiker × 9,9 dtk");
    expect(t.common.times(1)).toBe("1,0×");
  });
});
