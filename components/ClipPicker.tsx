"use client";

import { useRef, type ReactNode } from "react";
import { Minus, Plus } from "lucide-react";
import { t } from "@/lib/strings";
import { formatTime, SliderRow } from "./ui";

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round = (value: number) => Math.round(value * 100) / 100;

/**
 * Chooses a part of a video or a sound: drag the window along the track to move it, use the slider for its length,
 * and the buttons for a tenth of a second at a time. Works the same for a 5-second clip and a 5-minute song.
 *
 * [show] picks which of the three controls are drawn, so the track can sit on the main screen while the finer
 * controls sit in a folded section. All of them when left out.
 */
export default function ClipPicker({
  name,
  duration,
  start,
  length,
  minLength = 0.5,
  maxLength,
  onChange,
  background,
  testId,
  show = { track: true, fine: true, length: true },
}: {
  name: string;
  duration: number;
  start: number;
  length: number;
  minLength?: number;
  maxLength: number;
  onChange: (start: number, length: number) => void;
  background?: ReactNode;
  /** Lets automated tests find the controls whatever language is shown. */
  testId?: string;
  show?: { track?: boolean; fine?: boolean; length?: boolean };
}) {
  const track = useRef<HTMLDivElement>(null);
  const grab = useRef<number | null>(null);
  const longest = Math.min(maxLength, duration);
  const shortest = Math.min(minLength, longest);

  const move = (nextStart: number, nextLength = length) => {
    const safeLength = clamp(nextLength, shortest, longest);
    onChange(round(clamp(nextStart, 0, Math.max(0, duration - safeLength))), round(safeLength));
  };
  const timeAt = (clientX: number) => {
    const box = track.current!.getBoundingClientRect();
    return clamp((clientX - box.left) / box.width, 0, 1) * duration;
  };

  return (
    // Dragging here moves the clip, so it must not also count as a sideways swipe between the editor's steps.
    <div className="grid grid-cols-1 gap-2" data-noswipe>
      {show.track && (
        <div>
          <div
            ref={track}
            className="relative h-14 touch-none select-none overflow-hidden rounded-xl bg-surface-2"
            onPointerDown={(event) => {
              const time = timeAt(event.clientX);
              const inside = time >= start && time <= start + length;
              grab.current = inside ? time - start : length / 2;
              if (!inside) move(time - length / 2);
              try {
                event.currentTarget.setPointerCapture(event.pointerId);
              } catch {
                /* the pointer is already gone; dragging simply ends when it leaves */
              }
            }}
            onPointerMove={(event) => {
              if (grab.current !== null) move(timeAt(event.clientX) - grab.current);
            }}
            onPointerUp={() => (grab.current = null)}
            onPointerCancel={() => (grab.current = null)}
          >
            {background}
            <div
              role="slider"
              data-testid={testId ? `${testId}-start` : undefined}
              tabIndex={0}
              aria-label={t.clip.start(name)}
              aria-valuemin={0}
              aria-valuemax={Math.max(0, round(duration - length))}
              aria-valuenow={start}
              aria-valuetext={t.clip.range(formatTime(start), formatTime(start + length))}
              className="absolute inset-y-0 cursor-grab rounded-xl border-2 border-brand bg-brand/25 active:cursor-grabbing"
              style={{ left: `${(start / duration) * 100}%`, width: `max(14px, ${(length / duration) * 100}%)` }}
              onKeyDown={(event) => {
                const amount = event.shiftKey ? 1 : 0.1;
                if (event.key === "ArrowLeft") move(start - amount);
                else if (event.key === "ArrowRight") move(start + amount);
                else return;
                event.preventDefault();
              }}
            />
          </div>

          <div className="mt-1 flex justify-between text-xs tabular-nums text-muted">
            <span>0:00</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>
      )}
      {show.fine && (
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-muted">{t.clip.startsAt}</span>
          <div className="flex items-center gap-1">
            <button type="button" aria-label={t.clip.earlier(name)} className="grid size-10 place-items-center rounded-xl bg-surface-2 hover:bg-line" onClick={() => move(start - 0.1)}>
              <Minus size={16} />
            </button>
            <span className="w-16 text-center text-sm font-semibold tabular-nums">{formatTime(start)}</span>
            <button type="button" aria-label={t.clip.later(name)} className="grid size-10 place-items-center rounded-xl bg-surface-2 hover:bg-line" onClick={() => move(start + 0.1)}>
              <Plus size={16} />
            </button>
          </div>
        </div>
      )}
      {show.length && (
        <div>
          <SliderRow
            testId={testId ? `${testId}-length` : undefined}
            label={t.clip.length}
            value={length}
            display={t.common.seconds(length)}
            min={shortest}
            max={longest}
            step={0.1}
            disabled={longest <= shortest}
            onChange={(value) => move(start, value)}
          />
        </div>
      )}
    </div>
  );
}
