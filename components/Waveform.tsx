"use client";

import { useEffect, useMemo, useRef } from "react";
import { waveform } from "@/lib/audio";

/** A picture of the whole audio file, drawn behind the clip picker. */
export default function Waveform({ samples }: { samples: Float32Array }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const peaks = useMemo(() => waveform(samples, 240), [samples]);

  useEffect(() => {
    const node = canvas.current!;
    const draw = () => {
      const ratio = window.devicePixelRatio || 1;
      const width = node.clientWidth;
      const height = node.clientHeight;
      node.width = Math.max(1, Math.round(width * ratio));
      node.height = Math.max(1, Math.round(height * ratio));
      const ctx = node.getContext("2d")!;
      ctx.scale(ratio, ratio);
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "#EC4899";
      const loudest = Math.max(0.05, ...peaks);
      const bar = width / peaks.length;
      for (let i = 0; i < peaks.length; i++) {
        const tall = Math.max(2, (peaks[i]! / loudest) * (height - 8));
        ctx.fillRect(i * bar, (height - tall) / 2, Math.max(1, bar - 1), tall);
      }
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(node);
    return () => observer.disconnect();
  }, [peaks]);

  return <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 size-full opacity-70" />;
}
