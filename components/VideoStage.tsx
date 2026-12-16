"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { t } from "@/lib/strings";
import { cropRect, type Crop, type VideoSource } from "@/lib/video";

/**
 * The square the sticker is cut from, shown live: drag to move the picture inside it. The video here is always
 * muted, because a sticker never uses the video's own sound.
 */
export default function VideoStage({
  video,
  crop,
  onCrop,
  start,
  length,
  playing,
  onPlaying,
  restartKey,
  released = false,
}: {
  video: VideoSource;
  crop: Crop;
  onCrop: (crop: Crop) => void;
  start: number;
  length: number;
  playing: boolean;
  onPlaying: (playing: boolean) => void;
  /** Changing this restarts playback from the start of the clip. */
  restartKey: string | number;
  /**
   * True while stickers are being made. The preview then lets go of the video and shows a still of it instead:
   * many phones can only decode one or two videos at a time, and the one that matters then is the one the pictures
   * are taken from.
   */
  released?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const element = useRef<HTMLVideoElement>(null);
  const still = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number; crop: Crop } | null>(null);
  const [size, setSize] = useState(0);

  useEffect(() => {
    const node = box.current!;
    const observer = new ResizeObserver(() => setSize(node.clientWidth));
    observer.observe(node);
    setSize(node.clientWidth);
    return () => observer.disconnect();
  }, []);

  // Keep the picture inside the chosen clip: loop while playing, show the first frame while paused.
  useEffect(() => {
    const node = element.current!;
    let frame = 0;
    if (released) {
      // Keep what is on screen as a still, then give the decoder back.
      const canvas = still.current!;
      if (node.readyState >= 2 && node.videoWidth) {
        const shrink = Math.min(1, 720 / Math.max(node.videoWidth, node.videoHeight));
        canvas.width = Math.round(node.videoWidth * shrink);
        canvas.height = Math.round(node.videoHeight * shrink);
        try {
          canvas.getContext("2d")!.drawImage(node, 0, 0, canvas.width, canvas.height);
        } catch {
          /* no still, then: the square stays dark until the work is done */
        }
      }
      node.pause();
      node.removeAttribute("src");
      node.load();
      return;
    }
    if (!node.getAttribute("src")) node.src = video.url;
    if (!playing) {
      node.pause();
      // Jumping to the moment is what puts its picture on screen: a video that has neither played nor jumped shows
      // nothing, and inside the Android app a placeholder. A jump made before the video is known is ignored, so it
      // waits for that.
      const show = () => {
        node.currentTime = start;
      };
      if (node.readyState >= 1) show();
      else node.addEventListener("loadedmetadata", show, { once: true });
      return () => node.removeEventListener("loadedmetadata", show);
    }
    node.currentTime = start;
    void node.play().catch(() => onPlaying(false));
    const watch = () => {
      if (node.currentTime < start - 0.05 || node.currentTime >= Math.min(start + length, video.duration - 0.02)) node.currentTime = start;
      frame = requestAnimationFrame(watch);
    };
    frame = requestAnimationFrame(watch);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, start, length, restartKey, video.url, released]);

  const rect = cropRect(video.width, video.height, crop);
  const scale = size / rect.side;

  return (
    <div
      ref={box}
      data-testid="video-stage"
      className="relative mx-auto aspect-square w-full max-w-[340px] touch-none select-none overflow-hidden rounded-3xl bg-black ring-1 ring-line"
      onPointerDown={(event) => {
        drag.current = { x: event.clientX, y: event.clientY, crop };
        try {
            event.currentTarget.setPointerCapture(event.pointerId);
          } catch {
            /* the pointer is already gone; dragging simply ends when it leaves */
          }
      }}
      onPointerMove={(event) => {
        const from = drag.current;
        if (!from || scale === 0) return;
        const free = cropRect(video.width, video.height, from.crop);
        const rangeX = video.width - free.side;
        const rangeY = video.height - free.side;
        onCrop({
          zoom: from.crop.zoom,
          x: rangeX > 0 ? Math.min(1, Math.max(0, from.crop.x - (event.clientX - from.x) / scale / rangeX)) : 0.5,
          y: rangeY > 0 ? Math.min(1, Math.max(0, from.crop.y - (event.clientY - from.y) / scale / rangeY)) : 0.5,
        });
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      <canvas
        ref={still}
        aria-hidden
        className={`pointer-events-none absolute left-0 top-0 max-w-none ${released ? "" : "hidden"}`}
        style={{ width: video.width * scale, height: video.height * scale, transform: `translate(${-rect.sx * scale}px, ${-rect.sy * scale}px)` }}
      />
      <video
        ref={element}
        src={video.url}
        muted
        playsInline
        preload="auto"
        className={`pointer-events-none absolute left-0 top-0 max-w-none ${released ? "invisible" : ""}`}
        style={{ width: video.width * scale, height: video.height * scale, transform: `translate(${-rect.sx * scale}px, ${-rect.sy * scale}px)` }}
      />
      <button
        type="button"
        aria-label={playing ? t.video.pause : t.video.play}
        className="absolute bottom-3 right-3 grid size-11 place-items-center rounded-full bg-black/60 text-white backdrop-blur hover:bg-black/80"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={() => onPlaying(!playing)}
      >
        {playing ? <Pause size={18} /> : <Play size={18} />}
      </button>
      <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white/90 backdrop-blur">{t.video.drag}</span>
    </div>
  );
}
