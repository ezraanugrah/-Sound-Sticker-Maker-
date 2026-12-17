import { describe, expect, it } from "vitest";
import { CLIP_MAX_SECONDS, FRAME_RATES, LIMITS, speedPlan, TARGETS } from "@/lib/limits";

describe("a long clip as one sped-up sticker", () => {
  it("plays 25 seconds of video in one sticker under WhatsApp's 10 seconds", () => {
    const plan = speedPlan(25, "auto");
    expect(plan.frames).toBe(80);
    expect(plan.frameMs).toBe(124);
    expect(plan.frames * plan.frameMs).toBeLessThanOrEqual(TARGETS.animationMs);
    expect(plan.sampleFps).toBeCloseTo(3.2, 5);
    expect(plan.speed).toBeCloseTo(25 / 9.92, 5);
  });

  it("stays a valid WhatsApp sticker and takes every picture inside the clip, for every length and smoothness", () => {
    for (let tenths = 101; tenths <= CLIP_MAX_SECONDS * 10; tenths++) {
      const seconds = tenths / 10;
      for (const rate of ["auto", ...FRAME_RATES] as const) {
        const plan = speedPlan(seconds, rate);
        const shownMs = plan.frames * plan.frameMs;
        expect(shownMs).toBeLessThanOrEqual(LIMITS.animationMaxMs);
        expect(shownMs).toBeLessThanOrEqual(TARGETS.animationMs);
        expect(plan.frameMs).toBeGreaterThanOrEqual(LIMITS.frameMinMs);
        // The last picture is taken before the clip ends, and the pictures cover nearly all of it.
        const lastTaken = (plan.frames - 1) / plan.sampleFps;
        expect(lastTaken).toBeLessThan(seconds);
        expect(lastTaken).toBeGreaterThan(seconds * 0.95);
        // Faster than real time, by as much as the clip is longer than the sticker.
        expect(plan.speed).toBeGreaterThan(1);
        expect(plan.speed * shownMs).toBeCloseTo(seconds * 1000, 3);
      }
    }
  });
});
