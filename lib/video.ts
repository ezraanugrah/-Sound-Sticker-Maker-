import { LIMITS } from "./limits";
import { t } from "./strings";
import { videoFileProblem } from "./validate";
import { kindLabel, sniffVideo, type VideoKind } from "./videofile";

/** Where the square is taken from: zoom 1 is the largest square that fits; x and y (0 to 1) slide it across the video. */
export type Crop = { zoom: number; x: number; y: number };
export const DEFAULT_CROP: Crop = { zoom: 1, x: 0.5, y: 0.5 };
export const MAX_ZOOM = 4;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** The square in video pixels that [crop] selects. */
export function cropRect(width: number, height: number, crop: Crop) {
  const side = Math.min(width, height) / Math.min(MAX_ZOOM, Math.max(1, crop.zoom));
  return { side, sx: (width - side) * clamp01(crop.x), sy: (height - side) * clamp01(crop.y) };
}

export type VideoSource = {
  url: string;
  /**
   * What [url] was made from: the editor's own copy of the file, or the file itself when no copy could be made. The
   * video's sound is read from this, never from the chosen file again: a phone may let a file be read only once.
   */
  data: Blob;
  name: string;
  duration: number;
  width: number;
  height: number;
  /** What the file is, for a message if it later fails to play. Null when the file does not say. */
  kind: VideoKind | null;
};

/** A media element that failed or never answered, with what the browser itself said about it. */
class MediaFailure extends Error {
  constructor(
    message: string,
    readonly detail: string,
  ) {
    super(message);
  }
}

const MEDIA_ERRORS: Record<number, string> = { 1: "dibatalkan", 2: "file tidak terbaca", 3: "gambar tidak terurai", 4: "sumber ditolak" };

/** The browser's own reason for a failed video, short enough to read out. */
export function reasonOf(target: EventTarget): string {
  const error = (target as Partial<HTMLMediaElement>).error;
  if (!error) return "";
  const said = (error.message ?? "").trim();
  return `${MEDIA_ERRORS[error.code] ?? `kode ${error.code}`}${said ? `: ${said}` : ""}`.slice(0, 140);
}

/**
 * Waits for [ok] on a media element. A file the browser refuses ends in [message]; one that neither opens nor fails
 * within [timeoutMs] ends too, so the editor never waits forever.
 */
function waitFor(target: EventTarget, ok: string, message: string, timeoutMs = 0): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer =
      timeoutMs > 0 ? setTimeout(() => (done(), reject(new MediaFailure(t.video.tooSlow, t.video.noAnswer(Math.round(timeoutMs / 1000))))), timeoutMs) : undefined;
    const done = () => {
      clearTimeout(timer);
      target.removeEventListener(ok, onOk);
      target.removeEventListener("error", onError);
    };
    const onOk = () => (done(), resolve());
    const onError = () => (done(), reject(new MediaFailure(message, reasonOf(target))));
    target.addEventListener(ok, onOk);
    target.addEventListener("error", onError);
  });
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Opening reads only the start of a file, which takes a moment even for a large recording. */
const OPEN_TIMEOUT_MS = 30_000;

/** Why a video did not open, in words that fit what the file actually is. */
function explain(kind: VideoKind | null, failure: MediaFailure): string {
  if (!kind) return t.video.notVideo;
  const name = kindLabel(kind);
  if (!kind.complete) return t.video.incomplete(name);
  if (!kind.forBrowsers) return t.video.containerNo(name);
  return whyNot(kind, failure.detail);
}

/** Why a video that did open then failed to play, in the preview or while stickers were made from it. */
export function whyNot(kind: VideoKind | null, detail: string): string {
  if (!kind) return t.video.cannotPlayWhy(detail);
  return unplayable(kind) ?? t.video.deviceFailed(kindLabel(kind), detail);
}

/** The message for a picture format no browser plays, or that this one says it does not play; null otherwise. */
function unplayable(kind: VideoKind): string | null {
  if (!kind.codec) return null;
  if (!kind.ask) return t.video.codecNever(kindLabel(kind));
  return document.createElement("video").canPlayType(kind.ask) === "" ? t.video.codecNo(kindLabel(kind)) : null;
}

/** Reads the length and size of [data] as a video. Nothing is decoded here: the preview is what shows a picture. */
async function open(data: Blob, name: string, kind: VideoKind | null): Promise<VideoSource> {
  const url = URL.createObjectURL(data);
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "metadata";
  try {
    const ready = waitFor(video, "loadedmetadata", t.video.cannotPlay, OPEN_TIMEOUT_MS);
    video.src = url;
    await ready;
    if (!video.videoWidth || !video.videoHeight) {
      // A file with a video track whose pictures the device cannot decode opens as sound only.
      throw new Error(kind?.codec ? (unplayable(kind) ?? t.video.codecNo(kindLabel(kind))) : t.video.noPicture);
    }
    let duration = video.duration;
    if (!Number.isFinite(duration)) {
      // Some recordings do not store their length; seeking far ahead makes the browser work it out.
      const known = waitFor(video, "durationchange", t.video.cannotPlay);
      video.currentTime = 1e7;
      await Promise.race([known, sleep(3000)]);
      known.catch(() => undefined);
      duration = video.duration;
    }
    if (!Number.isFinite(duration) || duration <= 0) throw new Error(t.video.noLength);
    return { url, data, name, duration, width: video.videoWidth, height: video.videoHeight, kind };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  } finally {
    video.removeAttribute("src");
    video.load();
  }
}

/**
 * Opens a video file for editing. The file is only read on this device.
 *
 * The editor works from its own copy of the file, held by the browser. A phone can hand the browser a file that is
 * kept by another app or in the cloud, and such a file may be readable once and not again a minute later; the copy
 * is read once, here, and is then always there. If no copy can be made, the file itself is used.
 */
export async function loadVideo(file: File): Promise<VideoSource> {
  // Decided before anything is read, so an oversized file costs no time and no memory.
  const tooBig = videoFileProblem(file.size);
  if (tooBig) throw new Error(tooBig);
  let copy: Blob | null = null;
  try {
    copy = new Blob([await file.arrayBuffer()]);
  } catch {
    /* the storage would not hand the file over whole; it is read piece by piece below */
  }
  let kind: VideoKind | null = null;
  let looked = true;
  try {
    kind = await sniffVideo(copy ?? file);
  } catch {
    looked = false;
  }
  if (copy) {
    const type = kind?.container === "WebM" ? "video/webm" : kind?.container === "MOV" ? "video/quicktime" : file.type || "video/mp4";
    copy = new Blob([copy], { type });
  }
  let failure: MediaFailure | null = null;
  for (const data of copy ? [copy, file] : [file]) {
    try {
      return await open(data, file.name, kind);
    } catch (problem) {
      if (!(problem instanceof MediaFailure)) throw problem;
      failure = problem;
      // Nothing to gain from another try when the file itself is the reason.
      if (looked && (!kind || !kind.complete || !kind.forBrowsers)) break;
    }
  }
  if (!copy && !looked) throw new Error(t.video.unreadable);
  throw new Error(explain(kind, failure!));
}

export type CaptureOptions = {
  start: number;
  frames: number;
  fps: number;
  crop: Crop;
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
};

type FrameCallback = (callback: (now: number, metadata: { mediaTime: number }) => void) => number;

/** How long one jump inside the video may take before the work is given up. */
const SEEK_TIMEOUT_MS = 20_000;

/**
 * Takes [frames] pictures from [video], [fps] per second from [start], cropped to the chosen square and scaled to
 * 512 × 512. Only the picture is read: the video's own sound is never touched.
 *
 * [video] is the player the preview shows. Pictures are taken from that very player, not from a second one opened
 * for the purpose: a phone can refuse to play the same video twice at once, and a video that is on screen is one
 * the phone has already shown it can play. The preview is left paused when the work is done.
 *
 * A player that breaks on the way is opened again once. A phone takes the decoder away from a page that was in the
 * background, for one, and the player only finds out when it is next asked for a picture.
 */
export async function captureFrames(video: HTMLVideoElement, source: VideoSource, options: CaptureOptions): Promise<ImageBitmap[]> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await capture(video, source, options);
    } catch (problem) {
      if (!(problem instanceof MediaFailure) || options.signal?.aborted) throw problem;
      // Say what the file is and what the device said about it.
      if (attempt === 2) throw new Error(whyNot(source.kind, problem.detail));
      console.debug(`[frames] the player failed (${problem.detail}); opening the video again`);
      video.load();
      await sleep(400);
    }
  }
}

/**
 * The video is played once (muted) and pictures are taken as it passes each moment, which costs about as long as the
 * clip itself even for 4K recordings. Any moment that playback skipped is then fetched exactly by jumping to it;
 * jumping alone would work too, but takes about a second per picture on large videos.
 */
async function capture(video: HTMLVideoElement, source: VideoSource, { start, frames, fps, crop, onProgress, signal }: CaptureOptions): Promise<ImageBitmap[]> {
  const side = LIMITS.stickerSide;
  const out: (ImageBitmap | null)[] = new Array(frames).fill(null);
  try {
    video.pause();
    // A preview that failed earlier, or is still opening, gets its chance to open now.
    if (video.error) video.load();
    if (video.readyState < 1) await waitFor(video, "loadedmetadata", t.video.cannotPlay, OPEN_TIMEOUT_MS);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = side;
    const ctx = canvas.getContext("2d", { alpha: false })!;
    ctx.imageSmoothingQuality = "high";
    const rect = cropRect(video.videoWidth, video.videoHeight, crop);
    const draw = () => ctx.drawImage(video, rect.sx, rect.sy, rect.side, rect.side, 0, 0, side, side);
    const frameCallback: FrameCallback | undefined = (video as HTMLVideoElement & { requestVideoFrameCallback?: FrameCallback }).requestVideoFrameCallback?.bind(video);
    const last = Math.max(0, source.duration - 0.001);
    const targets = Array.from({ length: frames }, (_, i) => Math.min(start + i / fps, last));
    let done = 0;
    const keep = (index: number) =>
      createImageBitmap(canvas).then((bitmap) => {
        out[index] = bitmap;
        onProgress?.(++done, frames);
      });

    const seekTo = async (time: number) => {
      // A player that has already failed sends no further word; asking it to jump would only wait for nothing.
      if (video.error) throw new MediaFailure(t.video.cannotSeek, reasonOf(video));
      const presented = new Promise<void>((resolve) => (frameCallback ? frameCallback(() => resolve()) : resolve()));
      const seeked = waitFor(video, "seeked", t.video.cannotSeek, SEEK_TIMEOUT_MS);
      // One millisecond past the exact moment, so rounding never lands on the frame before the one wanted.
      video.currentTime = Math.min(time + 0.001, last);
      await seeked;
      // "seeked" means the picture for the new position is decoded; a short extra wait covers devices that show it a
      // moment later.
      await Promise.race([presented, new Promise((r) => setTimeout(r, 30))]);
    };

    await seekTo(targets[0]!);

    // Pass 1: play through the clip and take each picture as its moment goes by.
    await new Promise<void>((resolve) => {
      const tolerance = 0.5 / fps;
      const pending: Promise<void>[] = [];
      let next = 0;
      let finished = false;
      let lastTime = -1;
      let lastMove = performance.now();
      const finish = () => {
        if (finished) return;
        finished = true;
        clearInterval(timer);
        video.pause();
        void Promise.all(pending).then(() => resolve());
      };
      const look = (time: number) => {
        if (finished) return;
        if (signal?.aborted || video.error) return finish();
        if (time !== lastTime) {
          lastTime = time;
          lastMove = performance.now();
        } else if (performance.now() - lastMove > 1500) {
          return finish(); // playback is not moving (blocked or stalled): the second pass does the rest
        }
        let drawn = false;
        while (next < frames && targets[next]! <= time + 0.0005) {
          // A picture is only taken if playback is still close to the wanted moment; otherwise it is left for pass 2.
          if (time - targets[next]! <= tolerance) {
            if (!drawn) draw();
            drawn = true;
            pending.push(keep(next));
          }
          next++;
        }
        if (next >= frames || video.ended) finish();
      };
      const onFrame = (_now: number, metadata: { mediaTime: number }) => {
        look(metadata.mediaTime);
        if (!finished) frameCallback?.(onFrame);
      };
      frameCallback?.(onFrame);
      const timer = setInterval(() => look(video.currentTime), 15);
      // Small videos decode fast enough to be played at double speed.
      video.playbackRate = video.videoWidth * video.videoHeight > 1920 * 1080 ? 1 : 2;
      video.play().catch(finish);
    });

    // Pass 2: fetch exactly whatever playback skipped.
    const played = done;
    for (let i = 0; i < frames; i++) {
      if (out[i]) continue;
      signal?.throwIfAborted();
      await seekTo(targets[i]!);
      draw();
      await keep(i);
    }
    signal?.throwIfAborted();
    console.debug(`[frames] ${played} taken while playing, ${frames - played} by jumping`);
    return out as ImageBitmap[];
  } catch (error) {
    out.forEach((bitmap) => bitmap?.close());
    throw error;
  } finally {
    video.pause();
    video.playbackRate = 1;
  }
}
