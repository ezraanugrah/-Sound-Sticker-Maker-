/**
 * Writing Opus packets into an Ogg file, and reading one back to check it.
 * The browser's own encoder produces the Opus packets; this file only wraps them.
 * Formats: RFC 3533 (Ogg), RFC 7845 (Opus in Ogg), RFC 6716 (Opus packets).
 */

import { t } from "./strings";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let r = i << 24;
    for (let j = 0; j < 8; j++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
    table[i] = r >>> 0;
  }
  return table;
})();

/** The checksum Ogg uses for each page (CRC-32, polynomial 0x04C11DB7, no reflection). */
export function oggCrc(bytes: Uint8Array): number {
  let crc = 0;
  for (let i = 0; i < bytes.length; i++) crc = ((crc << 8) ^ CRC_TABLE[((crc >>> 24) ^ bytes[i]!) & 255]!) >>> 0;
  return crc;
}

/** Samples at 48 kHz that one Opus packet decodes to, read from its first bytes. */
export function opusPacketSamples(packet: Uint8Array): number {
  if (packet.length === 0) return 0;
  const toc = packet[0]!;
  const config = toc >> 3;
  let frame: number;
  if (config < 12) frame = [480, 960, 1920, 2880][config & 3]!;
  else if (config < 16) frame = [480, 960][config & 1]!;
  else frame = [120, 240, 480, 960][config & 3]!;
  const code = toc & 3;
  const count = code === 0 ? 1 : code === 3 ? (packet[1] ?? 0) & 63 : 2;
  return frame * count;
}

/** The identification header that starts every Ogg Opus file. */
export function opusHead(channels: number, preSkip: number, inputSampleRate: number): Uint8Array {
  const head = new Uint8Array(19);
  head.set([0x4f, 0x70, 0x75, 0x73, 0x48, 0x65, 0x61, 0x64]); // "OpusHead"
  const view = new DataView(head.buffer);
  head[8] = 1;
  head[9] = channels;
  view.setUint16(10, preSkip, true);
  view.setUint32(12, inputSampleRate, true);
  view.setInt16(16, 0, true); // output gain
  head[18] = 0; // channel mapping family: mono or stereo
  return head;
}

function page(serial: number, sequence: number, flags: number, granule: number, packets: Uint8Array[]): Uint8Array {
  const lacing: number[] = [];
  for (const p of packets) {
    let left = p.length;
    while (left >= 255) {
      lacing.push(255);
      left -= 255;
    }
    lacing.push(left);
  }
  if (lacing.length > 255) throw new Error("Too many segments for one Ogg page");
  const body = packets.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(27 + lacing.length + body);
  const view = new DataView(out.buffer);
  out.set([0x4f, 0x67, 0x67, 0x53]); // "OggS"
  out[5] = flags;
  view.setUint32(6, granule >>> 0, true);
  view.setUint32(10, Math.floor(granule / 2 ** 32), true);
  view.setUint32(14, serial, true);
  view.setUint32(18, sequence, true);
  out[26] = lacing.length;
  out.set(lacing, 27);
  let at = 27 + lacing.length;
  for (const p of packets) {
    out.set(p, at);
    at += p.length;
  }
  view.setUint32(22, oggCrc(out), true);
  return out;
}

export type OggOptions = {
  /** The OpusHead bytes from the encoder (or from [opusHead]). */
  head: Uint8Array;
  /** Samples of real sound, at 48 kHz, not counting the encoder's pre-skip. The file reports exactly this length. */
  samples: number;
  serial?: number;
  packetsPerPage?: number;
};

/**
 * Wraps Opus packets into an Ogg Opus file with no gaps in its timestamps: every page ends exactly where its packets
 * end, and only the last page is trimmed to the real length. WhatsApp rejects a pack whose sound has gaps.
 */
export function writeOggOpus(packets: Uint8Array[], { head, samples, serial = 0x53534d31, packetsPerPage = 50 }: OggOptions): Uint8Array {
  if (packets.length === 0) throw new Error("No sound to write");
  const preSkip = head[10]! | (head[11]! << 8);
  const end = preSkip + samples;

  // Keep only the packets needed to reach the end, so the last page trims less than one packet.
  const kept: Uint8Array[] = [];
  let decoded = 0;
  for (const p of packets) {
    if (decoded >= end) break;
    kept.push(p);
    decoded += opusPacketSamples(p);
  }
  if (decoded < end) throw new Error(t.create.encoderShort);

  const tags = new Uint8Array(8 + 4 + 3 + 4);
  tags.set([0x4f, 0x70, 0x75, 0x73, 0x54, 0x61, 0x67, 0x73]); // "OpusTags"
  new DataView(tags.buffer).setUint32(8, 3, true);
  tags.set([0x53, 0x53, 0x4d], 12); // vendor "SSM", no comments

  const pages: Uint8Array[] = [page(serial, 0, 0x02, 0, [head]), page(serial, 1, 0, 0, [tags])];
  let granule = 0;
  for (let i = 0, sequence = 2; i < kept.length; i += packetsPerPage, sequence++) {
    const group = kept.slice(i, i + packetsPerPage);
    const last = i + packetsPerPage >= kept.length;
    granule += group.reduce((n, p) => n + opusPacketSamples(p), 0);
    pages.push(page(serial, sequence, last ? 0x04 : 0, last ? end : granule, group));
  }

  const out = new Uint8Array(pages.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of pages) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

export type OggInfo = {
  channels: number;
  preSkip: number;
  durationMs: number;
  pages: number;
  /** Pages (other than the last) whose timestamp does not match the sound they carry. Must be 0. */
  gaps: number;
  /** Pages whose stored checksum is wrong. Must be 0. */
  badChecksums: number;
  packets: Uint8Array[];
};

/** Reads an Ogg Opus file the way WhatsApp's validator measures it. Returns null when it is not Ogg Opus. */
export function readOggOpus(b: Uint8Array): OggInfo | null {
  const is = (i: number, s: string) => i + s.length <= b.length && [...s].every((ch, k) => b[i + k] === ch.charCodeAt(0));
  if (b.length < 47 || !is(0, "OggS") || !is(28, "OpusHead")) return null;
  const channels = b[37]!;
  const preSkip = b[38]! | (b[39]! << 8);
  const packets: Uint8Array[] = [];
  let pending: number[] = [];
  let pages = 0;
  let gaps = 0;
  let badChecksums = 0;
  let lastGranule = -1;
  let expected = 0;
  let i = 0;
  while (i + 27 <= b.length && is(i, "OggS")) {
    const view = new DataView(b.buffer, b.byteOffset + i);
    const granule = view.getUint32(6, true) + view.getUint32(10, true) * 2 ** 32;
    const noGranule = view.getUint32(6, true) === 0xffffffff && view.getUint32(10, true) === 0xffffffff;
    const segments = b[i + 26]!;
    if (i + 27 + segments > b.length) return null;
    let length = 27 + segments;
    for (let s = 0; s < segments; s++) length += b[i + 27 + s]!;
    if (i + length > b.length) return null;

    const copy = b.slice(i, i + length);
    copy.fill(0, 22, 26);
    if (oggCrc(copy) !== view.getUint32(22, true)) badChecksums++;

    let at = i + 27 + segments;
    let pageSamples = 0;
    for (let s = 0; s < segments; s++) {
      const size = b[i + 27 + s]!;
      for (let k = 0; k < size; k++) pending.push(b[at + k]!);
      at += size;
      if (size < 255) {
        const packet = Uint8Array.from(pending);
        pending = [];
        if (pages >= 2) {
          packets.push(packet);
          pageSamples += opusPacketSamples(packet);
        }
      }
    }
    if (pages >= 2 && !noGranule) {
      expected += pageSamples;
      const isLast = (b[i + 5]! & 0x04) !== 0;
      if (!isLast && granule !== expected) gaps++;
      lastGranule = granule;
    }
    pages++;
    i += length;
  }
  if (lastGranule < 0) return null;
  return {
    channels,
    preSkip,
    durationMs: Math.floor((Math.max(0, lastGranule - preSkip) * 1000) / 48000),
    pages,
    gaps,
    badChecksums,
    packets,
  };
}
