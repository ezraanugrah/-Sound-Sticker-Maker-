import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { framePayload, muxAnimatedWebp, readAnimatedWebp, readChunks, animationOverhead } from "@/lib/webp";
import { oggCrc, opusHead, opusPacketSamples, readOggOpus, writeOggOpus } from "@/lib/ogg";
import { checkSound, checkSticker, isWhatsAppNewEnough, soundFileProblem, videoFileProblem } from "@/lib/validate";
import { autoFrameRate, INPUT, LIMITS } from "@/lib/limits";

// Real files made with ffmpeg for the Phase 1b test app, already checked with webpinfo, webpmux and an Ogg page checker.
const asset = (name: string) => new Uint8Array(readFileSync(`spike/export-proof/app/src/main/assets/packs/${name}`));

describe("Animated WebP", () => {
  it("reads real files the same way webpmux does", () => {
    const a1 = readAnimatedWebp(asset("aman/A1.webp"))!;
    expect([a1.width, a1.height, a1.frames, a1.totalMs, a1.minFrameMs]).toEqual([512, 512, 45, 2999, 66]);
    const b1 = readAnimatedWebp(asset("batas/B1.webp"))!;
    expect([b1.frames, b1.totalMs, b1.minFrameMs]).toEqual([99, 9900, 100]);
  });

  it("puts frames together into a file that reads back identically", () => {
    const source = readAnimatedWebp(asset("aman/A2.webp"))!;
    // Each frame of the source is ALPH/VP8 chunks; wrap one as a still picture and take it apart again.
    const stillOf = (payload: Uint8Array) => {
      const still = new Uint8Array(12 + payload.length);
      still.set([0x52, 0x49, 0x46, 0x46], 0);
      new DataView(still.buffer).setUint32(4, 4 + payload.length, true);
      still.set([0x57, 0x45, 0x42, 0x50], 8);
      still.set(payload, 12);
      return still;
    };
    const payloads = source.payloads.map((p) => framePayload(stillOf(p)));
    const made = muxAnimatedWebp(payloads, { width: 512, height: 512, frameMs: 80 });
    const back = readAnimatedWebp(made)!;
    expect([back.width, back.height, back.frames, back.totalMs, back.minFrameMs]).toEqual([512, 512, 45, 45 * 80, 80]);
    expect(new DataView(made.buffer).getUint32(4, true)).toBe(made.length - 8);
    expect(made.length).toBe(animationOverhead(45) + payloads.reduce((n, p) => n + p.length + (p.length & 1), 0));
    expect(readChunks(made)!.map((c) => c.fourcc).slice(0, 3)).toEqual(["VP8X", "ANIM", "ANMF"]);
    expect(checkSticker(made).problems).toEqual([]);
  });

  it("refuses damaged files and files of another kind", () => {
    expect(readAnimatedWebp(asset("aman/A1.opus"))).toBeNull();
    expect(readAnimatedWebp(asset("aman/A1.webp").slice(0, 5000))).toBeNull();
    expect(readAnimatedWebp(new Uint8Array(0))).toBeNull();
    expect(() => muxAnimatedWebp([new Uint8Array(10)], { width: 512, height: 512, frameMs: 80 })).toThrow();
  });
});

describe("Ogg Opus", () => {
  it("reads real files the way the official validator measures them", () => {
    const a1 = readOggOpus(asset("aman/A1.opus"))!;
    expect([a1.channels, a1.preSkip, a1.durationMs, a1.gaps, a1.badChecksums, a1.packets.length]).toEqual([1, 312, 3000, 0, 0, 151]);
    expect(readOggOpus(asset("batas/B1.opus"))!.durationMs).toBe(9900);
  });

  it("computes the same checksum ffmpeg wrote", () => {
    const file = asset("aman/A1.opus");
    const first = file.slice(0, 47);
    const stored = new DataView(first.buffer).getUint32(22, true);
    first.fill(0, 22, 26);
    expect(oggCrc(first)).toBe(stored);
  });

  it("writes a file with no gaps that reports the exact length asked for", () => {
    const source = readOggOpus(asset("batas/B2.opus"))!;
    expect(source.packets.every((p) => opusPacketSamples(p) === 960)).toBe(true);
    const samples = 4.25 * 48000;
    const made = writeOggOpus(source.packets, { head: opusHead(1, 312, 48000), samples });
    const back = readOggOpus(made)!;
    expect([back.channels, back.preSkip, back.durationMs, back.gaps, back.badChecksums]).toEqual([1, 312, 4250, 0, 0]);
    // Only the packets needed are kept: less than one packet (20 ms) is trimmed at the end.
    expect(back.packets.length).toBe(Math.ceil((312 + samples) / 960));
    expect(checkSound(made).problems).toEqual([]);
  });

  it("refuses to write more sound than the packets hold", () => {
    const source = readOggOpus(asset("aman/A1.opus"))!;
    expect(() => writeOggOpus(source.packets, { head: opusHead(1, 312, 48000), samples: 48000 * 5 })).toThrow();
  });
});

describe("rules", () => {
  it("accepts the test files and reports what is wrong with bad ones", () => {
    expect(checkSticker(asset("batas/B1.webp")).problems).toEqual([]);
    expect(checkSound(asset("batas/B1.opus")).problems).toEqual([]);
    expect(checkSticker(asset("aman/A1.opus")).problems.length).toBe(1);
    expect(checkSound(asset("aman/A1.webp")).problems.length).toBe(1);
    const source = readAnimatedWebp(asset("aman/A1.webp"))!;
    const tooLong = muxAnimatedWebp(source.payloads, { width: 512, height: 512, frameMs: 300 });
    expect(checkSticker(tooLong).problems.join(" ")).toContain("13,5 dtk");
    const tooFast = muxAnimatedWebp(source.payloads, { width: 512, height: 512, frameMs: 5 });
    expect(checkSticker(tooFast).problems.join(" ")).toContain("5 ms");
    const wrongSize = muxAnimatedWebp(source.payloads, { width: 256, height: 256, frameMs: 80 });
    expect(checkSticker(wrongSize).problems.join(" ")).toContain("256 × 256");
  });

  it("compares WhatsApp versions", () => {
    for (const v of ["2.26.48.10", "2.26.48.78", "2.26.49.1", "2.27.1.3", "3.0"]) expect(isWhatsAppNewEnough(v)).toBe(true);
    for (const v of ["2.26.48.9", "2.26.47.99", "2.25.99.99", "2.26.48", "", null]) expect(isWhatsAppNewEnough(v)).toBe(false);
  });

  it("keeps every automatic frame rate inside the frame-time and length limits", () => {
    for (const seconds of [0.5, 3, 5, 8, 9.9]) {
      const fps = autoFrameRate(seconds);
      const frameMs = Math.round(1000 / fps);
      expect(frameMs).toBeGreaterThanOrEqual(LIMITS.frameMinMs);
      expect(Math.floor(seconds * fps) * frameMs).toBeLessThanOrEqual(LIMITS.animationMaxMs);
    }
  });
});

describe("frame plan", () => {
  it("never plans an animation WhatsApp would refuse", async () => {
    const { framePlan, FRAME_RATES, TARGETS } = await import("@/lib/limits");
    for (const rate of ["auto", ...FRAME_RATES] as const) {
      for (const seconds of [0.5, 1, 3, 5, 5.5, 8, TARGETS.clipSeconds]) {
        const plan = framePlan(seconds, rate);
        expect(plan.frames).toBeGreaterThanOrEqual(2);
        expect(plan.frameMs).toBeGreaterThanOrEqual(LIMITS.frameMinMs);
        expect(plan.frames * plan.frameMs).toBeLessThanOrEqual(LIMITS.animationMaxMs);
      }
    }
    expect(framePlan(3, "auto")).toEqual({ fps: 15, frameMs: 67, frames: 45 });
    expect(framePlan(9.9, "auto")).toEqual({ fps: 8, frameMs: 125, frames: 79 });
  });
});

describe("Sound file limit", () => {
  const MB = 1024 * 1024;

  it("is 50 MB, as the project owner asked", () => {
    expect(INPUT.soundMaxBytes).toBe(50 * MB);
    expect(soundFileProblem(50 * MB)).toBeNull();
    expect(soundFileProblem(50 * MB + 1)).toBe("File suara itu 50,1 MB. Batasnya 50 MB: pilih file yang lebih kecil, atau potong dulu.");
  });
});

describe("Video file limit", () => {
  const MB = 1024 * 1024;

  it("is 50 MB", () => {
    expect(INPUT.videoMaxBytes).toBe(50 * MB);
  });

  it("opens a file of exactly 50 MB and anything smaller", () => {
    expect(videoFileProblem(50 * MB)).toBeNull();
    expect(videoFileProblem(49.9 * MB)).toBeNull();
    expect(videoFileProblem(1)).toBeNull();
  });

  it("refuses a file one byte over, and never describes it as 50.0 MB", () => {
    const problem = videoFileProblem(50 * MB + 1)!;
    expect(problem).toContain("50,1 MB");
    expect(problem).toContain("Batasnya 50 MB");
    expect(videoFileProblem(120 * MB)).toContain("120,0 MB");
  });
});
