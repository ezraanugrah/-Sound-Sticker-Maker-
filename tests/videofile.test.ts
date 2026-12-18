import { describe, expect, it } from "vitest";
import { isolateSoundTrack, kindLabel, sniffVideo, soundTracks } from "@/lib/videofile";

/** One box of an MP4 file: its size, its four-letter name, and what is inside. */
const box = (type: string, ...inside: (Uint8Array | number[])[]) => {
  const body = inside.map((part) => (part instanceof Uint8Array ? part : Uint8Array.from(part)));
  const size = 8 + body.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(size);
  new DataView(out.buffer).setUint32(0, size);
  out.set([...type].map((c) => c.charCodeAt(0)), 4);
  let at = 8;
  for (const part of body) {
    out.set(part, at);
    at += part.length;
  }
  return out;
};
const letters = (text: string) => [...text].map((c) => c.charCodeAt(0));
const zeros = (count: number) => new Array<number>(count).fill(0);
const join = (...parts: Uint8Array[]) => new Blob(parts.map((part) => part.slice().buffer));

/** A track as a camera or a downloader writes it: what kind it is, and the format of what it holds. */
const track = (kind: "vide" | "soun", format: string) =>
  box(
    "trak",
    box("tkhd", zeros(84)),
    box(
      "mdia",
      box("mdhd", zeros(24)),
      box("hdlr", zeros(8), letters(kind), zeros(12)),
      box("minf", box("stbl", box("stsd", zeros(4), [0, 0, 0, 1], [0, 0, 0, 86], letters(format), zeros(78)))),
    ),
  );
const ftyp = (brand = "isom") => box("ftyp", letters(brand), zeros(4), letters("isomiso2"));
const mdat = (bytes = 5000) => box("mdat", zeros(bytes));

describe("what a chosen video file really is", () => {
  it("reads the picture format of an MP4, wherever its table of contents is", async () => {
    const start = await sniffVideo(join(ftyp(), box("moov", box("mvhd", zeros(100)), track("soun", "mp4a"), track("vide", "avc1")), mdat()));
    expect(start).toMatchObject({ container: "MP4", codec: "H.264", complete: true, forBrowsers: true });
    expect(kindLabel(start!)).toBe("MP4 (H.264)");
    // Phones and downloaders often write the table of contents last.
    const end = await sniffVideo(join(ftyp(), box("free"), mdat(70_000), box("moov", track("vide", "hvc1"), track("soun", "mp4a"))));
    expect(kindLabel(end!)).toBe("MP4 (HEVC/H.265)");
    expect(end!.ask).toContain("hvc1");
  });

  it("tells the formats apart that a phone may not play", async () => {
    const of = async (format: string) => kindLabel((await sniffVideo(join(ftyp(), box("moov", track("vide", format)), mdat())))!);
    expect(await of("hev1")).toBe("MP4 (HEVC/H.265)");
    expect(await of("av01")).toBe("MP4 (AV1)");
    expect(await of("vp09")).toBe("MP4 (VP9)");
    expect(await of("mp4v")).toBe("MP4 (MPEG-4 lama)");
    expect(await of("dvh1")).toBe("MP4 (Dolby Vision)");
    // A format this app has no name for is shown as the file names it.
    expect(await of("xyz1")).toBe("MP4 (xyz1)");
    const old = await sniffVideo(join(ftyp(), box("moov", track("vide", "mp4v")), mdat()));
    expect(old!.ask).toBeNull();
  });

  it("names iPhone and old phone recordings by their container", async () => {
    expect(kindLabel((await sniffVideo(join(ftyp("qt  "), box("moov", track("vide", "avc1")), mdat())))!)).toBe("MOV (H.264)");
    expect(kindLabel((await sniffVideo(join(ftyp("3gp5"), box("moov", track("vide", "s263")), mdat())))!)).toBe("3GP (H.263)");
    // Older QuickTime files have no "ftyp" box at all.
    expect((await sniffVideo(join(box("wide"), mdat(), box("moov", track("vide", "avc1")))))!.container).toBe("MOV");
  });

  it("sees a file that was cut short", async () => {
    const whole = await join(ftyp(), mdat(70_000), box("moov", track("vide", "avc1"))).arrayBuffer();
    // The end is missing, and with it the table of contents.
    expect(await sniffVideo(new Blob([whole.slice(0, 40_000)]))).toMatchObject({ container: "MP4", complete: false });
    // The table of contents starts but does not end.
    expect(await sniffVideo(new Blob([whole.slice(0, whole.byteLength - 50)]))).toMatchObject({ complete: false });
  });

  it("says so when an MP4 holds sound only", async () => {
    expect(await sniffVideo(join(ftyp("M4A "), box("moov", track("soun", "mp4a")), mdat()))).toMatchObject({ container: "MP4", codec: null, complete: true });
  });

  it("knows the other containers, and which of them no browser opens", async () => {
    const file = (bytes: number[], length = 600) => new Blob([Uint8Array.from([...bytes, ...zeros(length - bytes.length)])]);
    expect(await sniffVideo(file([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 1, 0x42, 0x82, 0x84, ...letters("webm")]))).toMatchObject({ container: "WebM", forBrowsers: true });
    expect(await sniffVideo(file([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x82, 0x88, ...letters("matroska")]))).toMatchObject({ container: "MKV", forBrowsers: false });
    expect(await sniffVideo(file([...letters("RIFF"), 0, 0, 0, 0, ...letters("AVI LIST")]))).toMatchObject({ container: "AVI", forBrowsers: false });
    expect(await sniffVideo(file([...letters("FLV"), 1, 5]))).toMatchObject({ container: "FLV", forBrowsers: false });
    const ts = zeros(600);
    ts[0] = ts[188] = ts[376] = 0x47;
    expect(await sniffVideo(file(ts))).toMatchObject({ container: "MPEG-TS", forBrowsers: false });
  });

  it("does not take other files for a video", async () => {
    expect(await sniffVideo(new Blob(["ini bukan video, hanya tulisan biasa yang cukup panjang"]))).toBeNull();
    expect(await sniffVideo(new Blob([Uint8Array.from([0x89, ...letters("PNG"), 13, 10, 26, 10, ...zeros(40)])]))).toBeNull();
    expect(await sniffVideo(new Blob([]))).toBeNull();
  });
});

/** The top-level boxes of [bytes]: their names, and where each one starts. */
const topBoxes = (bytes: Uint8Array) => {
  const found: { type: string; at: number; size: number }[] = [];
  for (let at = 0; at + 8 <= bytes.length; ) {
    const size = new DataView(bytes.buffer, bytes.byteOffset + at).getUint32(0);
    found.push({ type: String.fromCharCode(...bytes.subarray(at + 4, at + 8)), at, size });
    if (size < 8) break;
    at += size;
  }
  return found;
};

describe("the sound tracks of a video", () => {
  it("lists them in file order, and none for a video without sound", async () => {
    const two = join(ftyp(), mdat(), box("moov", box("mvhd", zeros(100)), track("vide", "avc1"), track("soun", "ec-3"), track("soun", "mp4a")));
    expect(await soundTracks(two)).toEqual(["ec-3", "mp4a"]);
    expect(await soundTracks(join(ftyp(), box("moov", box("mvhd", zeros(100)), track("vide", "avc1")), mdat()))).toEqual([]);
    // Files of other kinds do not say.
    expect(await soundTracks(new Blob([Uint8Array.from([0x1a, 0x45, 0xdf, 0xa3, ...zeros(60)])]))).toBeNull();
  });

  it("leaves one sound track in a file without moving anything", async () => {
    const original = join(ftyp(), mdat(3000), box("moov", box("mvhd", zeros(100)), track("vide", "avc1"), track("soun", "ec-3"), track("soun", "mp4a")));
    const before = new Uint8Array(await original.arrayBuffer());
    const second = await isolateSoundTrack(original, 1);
    expect(second).not.toBeNull();
    const after = new Uint8Array(await second!.arrayBuffer());
    const boxesAfter = topBoxes(after);
    expect(boxesAfter.map((b) => b.type)).toEqual(["ftyp", "mdat", "free", "moov"]);
    // Everything before the new table of contents is where it was, so every position in it still points right.
    const oldMoov = topBoxes(before).find((b) => b.type === "moov")!;
    expect(Array.from(after.subarray(0, oldMoov.at + 4))).toEqual(Array.from(before.subarray(0, oldMoov.at + 4)));
    expect(Array.from(after.subarray(oldMoov.at + 8, oldMoov.at + oldMoov.size))).toEqual(Array.from(before.subarray(oldMoov.at + 8, oldMoov.at + oldMoov.size)));
    expect(await soundTracks(second!)).toEqual(["mp4a"]);
    expect(await soundTracks((await isolateSoundTrack(original, 0))!)).toEqual(["ec-3"]);
    expect(await isolateSoundTrack(original, 2)).toBeNull();
  });

  it("does not add to a file whose last box runs to its end", async () => {
    const open = new Uint8Array(await join(ftyp(), box("moov", box("mvhd", zeros(100)), track("soun", "mp4a")), mdat(100)).arrayBuffer());
    const mdatAt = topBoxes(open).find((b) => b.type === "mdat")!.at;
    new DataView(open.buffer).setUint32(mdatAt, 0); // size 0: "until the end of the file"
    expect(await isolateSoundTrack(new Blob([open]), 0)).toBeNull();
  });
});
