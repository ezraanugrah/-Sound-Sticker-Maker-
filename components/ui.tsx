"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { ChevronDown } from "lucide-react";

const VARIANTS = {
  primary: "bg-brand text-white hover:bg-brand/90 shadow-lg shadow-brand/20",
  accent: "bg-accent text-white hover:bg-accent/90",
  secondary: "bg-surface-2 text-fg hover:bg-line",
  ghost: "text-muted hover:text-fg",
  danger: "bg-danger/15 text-danger hover:bg-danger/25",
} as const;

export function Button({
  variant = "primary",
  small = false,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANTS; small?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-2xl font-semibold transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 ${
        small ? "min-h-10 px-3 text-sm" : "min-h-12 px-4 text-[15px]"
      } ${VARIANTS[variant]} ${className}`}
    />
  );
}

/**
 * For the box around a sticker picture. A long press on a picture opens the browser's own menu, whose "Share image"
 * sends WhatsApp a still picture (on the owner's phone: the page link with a black picture), never a sticker with
 * motion and sound. The picture inside takes no touches (`pointer-events-none`), and the box hides the menu.
 */
export const NO_IMAGE_MENU = "select-none [-webkit-touch-callout:none]";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`min-w-0 rounded-3xl border border-line bg-surface p-4 sm:p-5 ${className}`}>{children}</section>;
}

export function StepTitle({ step, title, hint }: { step: number; title: string; hint?: string }) {
  return (
    <div className="mb-3 flex items-center gap-3">
      <span className="grid size-8 flex-none place-items-center rounded-xl bg-brand/15 text-sm font-bold text-brand-soft">{step}</span>
      <div className="min-w-0">
        <h2 className="text-base font-semibold leading-tight">{title}</h2>
        {hint && <p className="truncate text-sm text-muted">{hint}</p>}
      </div>
    </div>
  );
}

const TONES = {
  info: "border-brand/40 bg-brand/10 text-fg",
  warn: "border-warn/40 bg-warn/10 text-fg",
  error: "border-danger/40 bg-danger/10 text-fg",
  success: "border-success/40 bg-success/10 text-fg",
} as const;

export function Notice({ tone = "info", children, className = "", testId }: { tone?: keyof typeof TONES; children: ReactNode; className?: string; testId?: string }) {
  return (
    <div role={tone === "error" ? "alert" : "status"} data-testid={testId} className={`rounded-2xl border px-4 py-3 text-sm leading-relaxed ${TONES[tone]} ${className}`}>
      {children}
    </div>
  );
}

/** Controls most people never need, folded away under one line so the screen stays simple. */
export function More({ label, children, testId }: { label: string; children: ReactNode; testId?: string }) {
  return (
    <details className="group rounded-2xl bg-surface-2/50 px-3" data-testid={testId}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-muted hover:text-fg [&::-webkit-details-marker]:hidden">
        {label}
        <ChevronDown size={16} className="flex-none transition group-open:rotate-180" />
      </summary>
      <div className="grid grid-cols-1 gap-4 pb-3 pt-1">{children}</div>
    </details>
  );
}

/** The file input is hidden; the visible control is this large, thumb-friendly drop area. */
export function FilePicker({
  accept,
  label,
  hint,
  icon,
  onFile,
  testId,
}: {
  accept: string;
  label: string;
  hint: string;
  icon: ReactNode;
  onFile: (file: File) => void;
  testId: string;
}) {
  return (
    <label
      className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-line bg-surface-2/40 px-4 py-8 text-center transition hover:border-brand/60 hover:bg-brand/5 focus-within:border-brand"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const file = event.dataTransfer.files[0];
        if (file) onFile(file);
      }}
    >
      <span className="grid size-12 place-items-center rounded-2xl bg-brand/15 text-brand-soft">{icon}</span>
      <span className="font-semibold">{label}</span>
      <span className="text-sm text-muted">{hint}</span>
      <input
        data-testid={testId}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
    </label>
  );
}

export function SliderRow({
  label,
  value,
  display,
  min,
  max,
  step,
  onChange,
  disabled,
  testId,
}: {
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  testId?: string;
}) {
  return (
    <label className={`block ${disabled ? "opacity-40" : ""}`}>
      <span className="mb-1 flex items-baseline justify-between text-sm">
        <span className="text-muted">{label}</span>
        <span className="font-semibold tabular-nums">{display}</span>
      </span>
      <input
        type="range"
        data-testid={testId}
        className="h-8 w-full"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div>
      <div className="mb-2 flex justify-between text-sm">
        <span>{label}</span>
        <span className="tabular-nums text-muted">{percent}%</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={label}>
        <div className="h-full rounded-full bg-gradient-to-r from-brand to-accent transition-[width] duration-200" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

/** 0:03.2 */
export function formatTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const rest = safe - minutes * 60;
  return `${minutes}:${rest < 10 ? "0" : ""}${rest.toFixed(1)}`;
}

export const formatKb = (bytes: number) => `${Math.ceil(bytes / 1024)} KB`;
