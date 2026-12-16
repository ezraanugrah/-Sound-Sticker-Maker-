import { LIMITS } from "./limits";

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

function waitFor(target: EventTarget, ok: string, message: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const done = () => {
      target.removeEventListener(ok, onOk);
      target.removeEventListener("error", onError);
    };
    const onOk = () => (done(), resolve());
    const onError = () => (done(), reject(new Error(message)));
    target.addEventListener(ok, onOk);
    target.addEventListener("error", onError);
  });
}

const CANNOT_PLAY = "This browser cannot play that video. Try an MP4 (H.264) or WebM file.";

/** Opens a video file for editing. The file is only read on this device. */
export async function loadVideo(file: File): Promise<VideoSource> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "metadata";
  try {
    const ready = waitFor(video, "loadedmetadata", CANNOT_PLAY);
    video.src = url;
    await ready;
    if (!video.videoWidth || !video.videoHeight) throw new Error("That file has no picture. Choose a video file.");
    let duration = video.duration;
    if (!Number.isFinite(duration)) {
      // Some recordings do not store their length; seeking far ahead makes the browser work it out.
      const known = waitFor(video, "durationchange", CANNOT_PLAY);
      video.currentTime = 1e7;
      await Promise.race([known, new Promise((r) => setTimeout(r, 3000))]);
      duration = video.duration;
    }
    if (!Number.isFinite(duration) || duration <= 0) throw new Error("The length of that video could not be read.");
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

/**
 * Takes [frames] pictures from the video, [fps] per second from [start], cropped to the chosen square and scaled to
 * 512 × 512. Only the picture is read: the video's own sound is never touched.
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
  const out: ImageBitmap[] = [];
  try {
    const ready = waitFor(video, "loadeddata", CANNOT_PLAY);
    video.src = source.url;
    await ready;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = side;
    const ctx = canvas.getContext("2d", { alpha: false })!;
    ctx.imageSmoothingQuality = "high";
    const rect = cropRect(video.videoWidth, video.videoHeight, crop);
    const frameCallback = (video as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number }).requestVideoFrameCallback?.bind(video);

    for (let i = 0; i < frames; i++) {
      signal?.throwIfAborted();
      const time = Math.min(start + i / fps, Math.max(0, source.duration - 0.001));
      if (Math.abs(video.currentTime - time) > 1e-4 || i === 0) {
        const presented = new Promise<void>((resolve) => (frameCallback ? frameCallback(() => resolve()) : resolve()));
        const seeked = waitFor(video, "seeked", "The video could not be read at that position.");
        video.currentTime = time;
        await seeked;
        // The picture for the new position can arrive a moment after "seeked".
        await Promise.race([presented, new Promise((r) => setTimeout(r, 120))]);
      }
      ctx.drawImage(video, rect.sx, rect.sy, rect.side, rect.side, 0, 0, side, side);
      out.push(await createImageBitmap(canvas));
      onProgress?.(i + 1, frames);
    }
    return out;
  } catch (error) {
    out.forEach((b) => b.close());
    throw error;
  } finally {
    video.removeAttribute("src");
    video.load();
    video.remove();
  }
}
