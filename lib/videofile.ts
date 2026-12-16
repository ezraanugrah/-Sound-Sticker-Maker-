/**
 * What a chosen file really is, read from its bytes instead of from its name. A file called "video.mp4" can hold
 * pictures in several formats, and a device plays some of them and not others; when a video does not open, this is
 * what lets the app say why instead of telling someone who chose an MP4 to "try an MP4".
 *
 * Nothing here decodes video. It only reads the container's table of contents: a few kilobytes, wherever in the file
 * they are.
 */
export type VideoKind = {
  /** "MP4", "MOV", "3GP", "WebM", "MKV", "AVI", … */
  container: string;
  /** The picture format, when the file has a video track and says what it is: "H.264", "HEVC (H.265)", … */
  codec: string | null;
  /** What to ask the browser about ("video/mp4; codecs=…"), for formats a browser may play. */
  ask: string | null;
  /** False when the table of contents is missing: a download or a save that was cut short. */
  complete: boolean;
  /** False for containers no browser opens, whatever is inside. */
  forBrowsers: boolean;
};

/** "MP4 (H.264)", "WebM", "AVI". */
export const kindLabel = (kind: VideoKind) => (kind.codec ? `${kind.container} (${kind.codec})` : kind.container);

const CODECS: Record<string, [name: string, ask: string | null]> = {
  avc1: ["H.264", 'video/mp4; codecs="avc1.42E01E"'],
  avc3: ["H.264", 'video/mp4; codecs="avc1.42E01E"'],
  hvc1: ["HEVC/H.265", 'video/mp4; codecs="hvc1.1.6.L93.B0"'],
  hev1: ["HEVC/H.265", 'video/mp4; codecs="hev1.1.6.L93.B0"'],
  dvh1: ["Dolby Vision", 'video/mp4; codecs="dvh1.05.01"'],
  dvhe: ["Dolby Vision", 'video/mp4; codecs="dvhe.05.01"'],
  av01: ["AV1", 'video/mp4; codecs="av01.0.05M.08"'],
  vp09: ["VP9", 'video/mp4; codecs="vp09.00.10.08"'],
  vp08: ["VP8", 'video/mp4; codecs="vp8"'],
  mp4v: ["MPEG-4 lama", null],
  s263: ["H.263", null],
  h263: ["H.263", null],
  jpeg: ["Motion JPEG", null],
  mjpa: ["Motion JPEG", null],
  mjpb: ["Motion JPEG", null],
  apch: ["ProRes", null],
  apcn: ["ProRes", null],
  apcs: ["ProRes", null],
  apco: ["ProRes", null],
  ap4h: ["ProRes", null],
  encv: ["terkunci/DRM", null],
};

const text = (bytes: Uint8Array, at: number, length: number) => String.fromCharCode(...bytes.subarray(at, at + length));
const read = async (file: Blob, from: number, to: number) => new Uint8Array(await file.slice(from, Math.min(to, file.size)).arrayBuffer());
const u32 = (bytes: Uint8Array, at: number) => ((bytes[at]! << 24) | (bytes[at + 1]! << 16) | (bytes[at + 2]! << 8) | bytes[at + 3]!) >>> 0;

type Box = { type: string; start: number; end: number };

/** The boxes that lie side by side between [from] and [to]. Stops quietly at anything that does not add up. */
function boxes(bytes: Uint8Array, from: number, to: number): Box[] {
  const found: Box[] = [];
  let at = from;
  while (at + 8 <= to) {
    let size = u32(bytes, at);
    let header = 8;
    if (size === 1) {
      if (at + 16 > to) break;
      size = u32(bytes, at + 8) * 2 ** 32 + u32(bytes, at + 12);
      header = 16;
    } else if (size === 0) size = to - at;
    if (size < header) break;
    found.push({ type: text(bytes, at + 4, 4), start: at + header, end: Math.min(to, at + size) });
    at += size;
  }
  return found;
}

/** The picture format of the first video track in a "moov" box, or null when it has none. */
function videoTrackFormat(moov: Uint8Array): string | null {
  const inside = (box: Box, type: string) => boxes(moov, box.start, box.end).find((child) => child.type === type);
  for (const track of boxes(moov, 0, moov.length).filter((box) => box.type === "trak")) {
    const media = inside(track, "mdia");
    const handler = media && inside(media, "hdlr");
    // hdlr: version and flags (4), pre_defined (4), then the kind of track.
    if (!media || !handler || text(moov, handler.start + 8, 4) !== "vide") continue;
    const info = inside(media, "minf");
    const table = info && inside(info, "stbl");
    const description = table && inside(table, "stsd");
    // stsd: version and flags (4), number of entries (4), then the first entry: its size (4) and its format (4).
    if (description && description.start + 16 <= description.end) return text(moov, description.start + 12, 4);
    return "";
  }
  return null;
}

const MOOV_MAX_BYTES = 16 * 1024 * 1024;

/** An MP4, MOV or 3GP file: walks the top-level boxes to the table of contents, which may be at either end. */
async function isoKind(file: Blob, brand: string): Promise<VideoKind> {
  const container = brand.startsWith("qt") ? "MOV" : brand.startsWith("3g") ? "3GP" : "MP4";
  let at = 0;
  for (let guard = 0; guard < 400 && at + 8 <= file.size; guard++) {
    const head = await read(file, at, at + 16);
    if (head.length < 8) break;
    let size = u32(head, 0);
    let header = 8;
    if (size === 1 && head.length >= 16) {
      size = u32(head, 8) * 2 ** 32 + u32(head, 12);
      header = 16;
    } else if (size === 0) size = file.size - at;
    if (size < header) break;
    if (text(head, 4, 4) === "moov") {
      // A table of contents that runs past the end of the file is a file that was cut short.
      if (at + size > file.size) break;
      const format = videoTrackFormat(await read(file, at + header, at + Math.min(size, MOOV_MAX_BYTES)));
      if (format === null) return { container, codec: null, ask: null, complete: true, forBrowsers: true };
      const known = CODECS[format];
      return { container, codec: known?.[0] ?? (format.trim() || null), ask: known ? known[1] : null, complete: true, forBrowsers: true };
    }
    at += size;
  }
  return { container, codec: null, ask: null, complete: false, forBrowsers: true };
}

const other = (container: string, forBrowsers: boolean): VideoKind => ({ container, codec: null, ask: null, complete: true, forBrowsers });

/** Reads what [file] is. Null when it is no video container this app knows. */
export async function sniffVideo(file: Blob): Promise<VideoKind | null> {
  const head = await read(file, 0, 4096);
  if (head.length < 12) return null;
  const at4 = text(head, 4, 4);
  if (at4 === "ftyp") return isoKind(file, text(head, 8, 4));
  // Older QuickTime and some recorders start straight with the data or the table of contents.
  if (["moov", "mdat", "wide", "free", "skip"].includes(at4)) return isoKind(file, at4 === "moov" || at4 === "mdat" ? "mp4 " : "qt  ");
  if (head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3) {
    const start = text(head, 0, Math.min(head.length, 96));
    return start.includes("webm") ? other("WebM", true) : other("MKV", false);
  }
  const start = text(head, 0, 4);
  if (start === "RIFF" && text(head, 8, 4) === "AVI ") return other("AVI", false);
  if (start.startsWith("FLV")) return other("FLV", false);
  if (start === "OggS") return other("Ogg", true);
  if (head[0] === 0x30 && head[1] === 0x26 && head[2] === 0xb2 && head[3] === 0x75) return other("WMV", false);
  if (head[0] === 0x00 && head[1] === 0x00 && head[2] === 0x01 && head[3] === 0xba) return other("MPEG", false);
  if (head[0] === 0x47 && head.length > 376 && head[188] === 0x47 && head[376] === 0x47) return other("MPEG-TS", false);
  return null;
}
