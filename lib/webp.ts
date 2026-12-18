/**
 * Reading and writing the WebP container (RIFF). The browser encodes each picture; this file only puts the encoded
 * pictures together into one Animated WebP, and reads one back to check it.
 * Format: https://developers.google.com/speed/webp/docs/riff_container
 */

export type WebpChunk = { fourcc: string; start: number; size: number };

const text = (b: Uint8Array, i: number, n = 4) => String.fromCharCode(...b.subarray(i, i + n));
const le32 = (b: Uint8Array, i: number) => (b[i]! | (b[i + 1]! << 8) | (b[i + 2]! << 16) | (b[i + 3]! << 24)) >>> 0;
const le24 = (b: Uint8Array, i: number) => b[i]! | (b[i + 1]! << 8) | (b[i + 2]! << 16);

/** Chunks inside [from, to). Returns null when the data is cut short or malformed. */
function chunksIn(b: Uint8Array, from: number, to: number): WebpChunk[] | null {
  const chunks: WebpChunk[] = [];
  let i = from;
  while (i + 8 <= to) {
    const size = le32(b, i + 4);
    const start = i + 8;
    if (start + size > to) return null;
    chunks.push({ fourcc: text(b, i), start, size });
    i = start + size + (size & 1);
  }
  return i === to || i === to + 1 ? chunks : null;
}

/** Top-level chunks of a WebP file, or null when it is not one. */
export function readChunks(b: Uint8Array): WebpChunk[] | null {
  if (b.length < 12 || text(b, 0) !== "RIFF" || text(b, 8) !== "WEBP") return null;
  return chunksIn(b, 12, Math.min(b.length, le32(b, 4) + 8));
}

/**
 * The encoded picture inside a still WebP, as the chunks an animation frame needs (ALPH if present, then VP8 or VP8L),
 * headers included. Colour profiles and metadata are left out.
 */
export function framePayload(still: Uint8Array): Uint8Array {
  const chunks = readChunks(still);
  if (!chunks) throw new Error("Not a WebP picture");
  const wanted = chunks.filter((c) => c.fourcc === "ALPH" || c.fourcc === "VP8 " || c.fourcc === "VP8L");
  if (!wanted.some((c) => c.fourcc !== "ALPH")) throw new Error("WebP picture has no image data");
  const parts = wanted.map((c) => still.subarray(c.start - 8, c.start + c.size + (c.size & 1)));
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    // A picture that ends on an odd size has no padding byte in the source; the output array is zero-filled already.
    out.set(p.subarray(0, Math.min(p.length, out.length - at)), at);
    at += p.length;
  }
  return out;
}

/** Bytes the container adds around the encoded pictures of an animation with [frames] frames. */
export function animationOverhead(frames: number): number {
  return 12 + 18 + 14 + frames * 24;
}

export type MuxOptions = { width: number; height: number; frameMs: number; hasAlpha?: boolean };

/** Puts encoded pictures (from [framePayload]) together into one looping Animated WebP. */
export function muxAnimatedWebp(payloads: Uint8Array[], { width, height, frameMs, hasAlpha = false }: MuxOptions): Uint8Array {
  if (payloads.length < 2) throw new Error("An animation needs at least two frames");
  const padded = (n: number) => n + (n & 1);
  const total = animationOverhead(payloads.length) + payloads.reduce((n, p) => n + padded(p.length), 0);
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  let at = 0;
  const tag = (s: string) => {
    for (let i = 0; i < 4; i++) out[at + i] = s.charCodeAt(i);
    at += 4;
  };
  const u32 = (v: number) => {
    view.setUint32(at, v, true);
    at += 4;
  };
  const u24 = (v: number) => {
    out[at] = v & 255;
    out[at + 1] = (v >> 8) & 255;
    out[at + 2] = (v >> 16) & 255;
    at += 3;
  };

  tag("RIFF");
  u32(total - 8);
  tag("WEBP");

  tag("VP8X");
  u32(10);
  out[at] = 0x02 | (hasAlpha ? 0x10 : 0); // animation (+ alpha)
  at += 4;
  u24(width - 1);
  u24(height - 1);

  tag("ANIM");
  u32(6);
  u32(0); // background colour: ignored by viewers
  view.setUint16(at, 0, true); // loop forever
  at += 2;

  for (const payload of payloads) {
    tag("ANMF");
    u32(16 + padded(payload.length));
    u24(0); // x
    u24(0); // y
    u24(width - 1);
    u24(height - 1);
    u24(frameMs);
    out[at] = 0x02; // do not blend with the previous frame, do not dispose
    at += 1;
    out.set(payload, at);
    at += padded(payload.length);
  }
  return out;
}

export type AnimationInfo = {
  width: number;
  height: number;
  frames: number;
  totalMs: number;
  minFrameMs: number;
  durations: number[];
  payloads: Uint8Array[];
};

/** Reads an Animated WebP back. Returns null when the file is not an animation or is damaged. */
export function readAnimatedWebp(b: Uint8Array): AnimationInfo | null {
  const chunks = readChunks(b);
  if (!chunks) return null;
  const vp8x = chunks.find((c) => c.fourcc === "VP8X");
  if (!vp8x || vp8x.size < 10) return null;
  const durations: number[] = [];
  const payloads: Uint8Array[] = [];
  for (const c of chunks) {
    if (c.fourcc !== "ANMF" || c.size < 16) continue;
    if (!chunksIn(b, c.start + 16, c.start + c.size)) return null;
    durations.push(le24(b, c.start + 12));
    payloads.push(b.subarray(c.start + 16, c.start + c.size));
  }
  if (durations.length === 0) return null;
  return {
    width: le24(b, vp8x.start + 4) + 1,
    height: le24(b, vp8x.start + 7) + 1,
    frames: durations.length,
    totalMs: durations.reduce((a, d) => a + d, 0),
    minFrameMs: Math.min(...durations),
    durations,
    payloads,
  };
}

/**
 * A fully see-through square: a lossless (VP8L) picture of [side] × [side] in which every pixel is transparent. The
 * picture is written by hand, so it needs no encoder: all five of its codes hold a single symbol (0), which takes no
 * bits at all, so the pixels themselves take no room. 8 bytes for any size.
 */
export function blankLossless(side: number): Uint8Array {
  const bits: number[] = [];
  const put = (value: number, count: number) => {
    for (let i = 0; i < count; i++) bits.push((value >> i) & 1);
  };
  put(0x2f, 8); // VP8L signature
  put(side - 1, 14);
  put(side - 1, 14);
  put(1, 1); // has alpha
  put(0, 3); // version 0
  put(0, 1); // no transforms
  put(0, 1); // no colour cache
  put(0, 1); // one set of codes for the whole picture
  // Green, red, blue, alpha and distance: each a "simple" code with one symbol, 0, given in one bit.
  for (let code = 0; code < 5; code++) {
    put(1, 1);
    put(0, 1);
    put(0, 1);
    put(0, 1);
  }
  const data = new Uint8Array(Math.ceil(bits.length / 8));
  bits.forEach((bit, i) => (data[i >> 3]! |= bit << (i & 7)));
  // As a chunk: "VP8L", its size, the data and a padding byte when the size is odd.
  const chunk = new Uint8Array(8 + data.length + (data.length & 1));
  chunk.set([0x56, 0x50, 0x38, 0x4c], 0);
  new DataView(chunk.buffer).setUint32(4, data.length, true);
  chunk.set(data, 8);
  return chunk;
}

/** A blank sticker: an animation of two fully see-through frames, so it is allowed in an animated pack. */
export function blankSticker(side: number, frameMs = 500): Uint8Array {
  const frame = blankLossless(side);
  return muxAnimatedWebp([frame, frame], { width: side, height: side, frameMs, hasAlpha: true });
}
