import { LIMITS } from "./limits";
import { t } from "./strings";
import { videoFileProblem } from "./validate";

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

export type VideoSource = { url: string; name: string; duration: number; width: number; height: number };

/**
 * Waits for [ok] on a media element. A file the browser refuses ends in [message]; one that neither opens nor fails
 * within [timeoutMs] ends too, so the editor never waits forever.
 */
function waitFor(target: EventTarget, ok: string, message: string, timeoutMs = 0): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = timeoutMs > 0 ? setTimeout(() => (done(), reject(new Error(t.video.tooSlow))), timeoutMs) : undefined;
    const done = () => {
      clearTimeout(timer);
      target.removeEventListener(ok, onOk);
      target.removeEventListener("error", onError);
    };
    const onOk = () => (done(), resolve());
    const onError = () => (done(), reject(new Error(message)));
    target.addEventListener(ok, onOk);
    target.addEventListener("error", onError);
  });
}

const CANNOT_PLAY = t.video.cannotPlay;

/** Opening reads only the start of a file, which takes a moment even for a large recording. */
const OPEN_TIMEOUT_MS = 30_000;

/** Opens a video file for editing. The file is only read on this device. */
export async function loadVideo(file: File): Promise<VideoSource> {
  // Decided before anything is read, so an oversized file costs no time and no memory.
  const tooBig = videoFileProblem(file.size);
  if (tooBig) throw new Error(tooBig);
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "metadata";
  try {
    const ready = waitFor(video, "loadedmetadata", CANNOT_PLAY, OPEN_TIMEOUT_MS);
    video.src = url;
    await ready;
    if (!video.videoWidth || !video.videoHeight) throw new Error(t.video.noPicture);
    let duration = video.duration;
    if (!Number.isFinite(duration)) {
      // Some recordings do not store their length; seeking far ahead makes the browser work it out.
      const known = waitFor(video, "durationchange", CANNOT_PLAY);
      video.currentTime = 1e7;
      await Promise.race([known, new Promise((r) => setTimeout(r, 3000))]);
      duration = video.duration;
    }
    if (!Number.isFinite(duration) || duration <= 0) throw new Error(t.video.noLength);
    return { url, name: file.name, duration, width: video.videoWidth, height: video.videoHeight };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  } finally {
    video.removeAttribute("src");
    video.load();
  }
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

/**
 * Takes [frames] pictures from the video, [fps] per second from [start], cropped to the chosen square and scaled to
 * 512 × 512. Only the picture is read: the video's own sound is never touched.
 *
 * The video is played once (muted) and pictures are taken as it passes each moment, which costs about as long as the
 * clip itself even for 4K recordings. Any moment that playback skipped is then fetched exactly by jumping to it;
 * jumping alone would work too, but takes about a second per picture on large videos.
 */
export async function captureFrames(source: VideoSource, { start, frames, fps, crop, onProgress, signal }: CaptureOptions): Promise<ImageBitmap[]> {
  const side = LIMITS.stickerSide;
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  // Kept in the page (but invisible) so the browser keeps decoding frames for it.
  Object.assign(video.style, { position: "fixed", left: "0", top: "0", width: "2px", height: "2px", opacity: "0", pointerEvents: "none" });
  document.body.appendChild(video);
  const out: (ImageBitmap | null)[] = new Array(frames).fill(null);
  try {
    const ready = waitFor(video, "loadeddata", CANNOT_PLAY, OPEN_TIMEOUT_MS);
    video.src = source.url;
    await ready;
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
      const presented = new Promise<void>((resolve) => (frameCallback ? frameCallback(() => resolve()) : resolve()));
      const seeked = waitFor(video, "seeked", t.video.cannotSeek);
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
        if (signal?.aborted) return finish();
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
    video.removeAttribute("src");
    video.load();
    video.remove();
  }
}
