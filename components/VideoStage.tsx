"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { Pause, Play } from "lucide-react";
import { t } from "@/lib/strings";
import { cropRect, reasonOf, type Crop, type VideoSource } from "@/lib/video";

/**
 * The square the sticker is cut from, shown live: drag to move the picture inside it. The video here is always
 * muted: what is heard is the sticker's own sound (the video's sound as decoded for the sticker, or another one),
 * played alongside.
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
  player,
  busy = false,
  rate = 1,
  onProblem,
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
  /** The player itself. The sticker's pictures are taken from it, so the device only ever plays this video once. */
  player: RefObject<HTMLVideoElement | null>;
  /** True while stickers are being made: the pictures are being taken from the player, and the preview leaves it alone. */
  busy?: boolean;
  /** How fast the clip plays: faster than 1 when a long clip becomes one sped-up sticker, so the preview shows it so. */
  rate?: number;
  /** Told what the device said when it could not play the video, and null once the video plays after all. */
  onProblem: (detail: string | null) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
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
    const node = player.current!;
    let frame = 0;
    if (busy) return;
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
    node.playbackRate = rate;
    void node.play().catch(() => onPlaying(false));
    const watch = () => {
      if (node.currentTime < start - 0.05 || node.currentTime >= Math.min(start + length, video.duration - 0.02)) node.currentTime = start;
      frame = requestAnimationFrame(watch);
    };
    frame = requestAnimationFrame(watch);
    return () => {
      cancelAnimationFrame(frame);
      node.playbackRate = 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, start, length, restartKey, video.url, busy, rate]);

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
      <video
        ref={player}
        src={video.url}
        muted
        playsInline
        preload="auto"
        className="pointer-events-none absolute left-0 top-0 max-w-none"
        style={{ width: video.width * scale, height: video.height * scale, transform: `translate(${-rect.sx * scale}px, ${-rect.sy * scale}px)` }}
        onLoadedData={() => onProblem(null)}
        onError={(event) => {
          // While stickers are made the failure belongs to that work, which reports it itself.
          if (!busy && event.currentTarget.error) onProblem(reasonOf(event.currentTarget));
        }}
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
