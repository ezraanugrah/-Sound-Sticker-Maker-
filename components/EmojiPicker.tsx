"use client";

import { LIMITS } from "@/lib/limits";

const CHOICES = ["😀", "😂", "🤣", "😍", "😎", "😭", "😡", "😱", "🥳", "🤔", "😴", "🤯", "👍", "👏", "🙏", "💪", "❤️", "🔥", "🎉", "🎵", "🔊", "💀", "👀", "✨", "💯", "🐱", "🐶", "⚽"];

/** WhatsApp asks for 1 to 3 emoji per sticker. Tapping a chosen one removes it, unless it is the last. */
export default function EmojiPicker({ value, onChange }: { value: string[]; onChange: (emojis: string[]) => void }) {
  const toggle = (emoji: string) => {
    if (value.includes(emoji)) {
      if (value.length > LIMITS.emojiMin) onChange(value.filter((e) => e !== emoji));
    } else if (value.length < LIMITS.emojiMax) {
      onChange([...value, emoji]);
    } else {
      onChange([...value.slice(1), emoji]);
    }
  };
  return (
    <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-[repeat(14,minmax(0,1fr))]">
      {CHOICES.map((emoji) => (
        <button
          key={emoji}
          type="button"
          aria-pressed={value.includes(emoji)}
          onClick={() => toggle(emoji)}
          className={`grid grid-cols-1 aspect-square place-items-center rounded-xl text-xl transition ${value.includes(emoji) ? "bg-brand/30 ring-2 ring-brand" : "bg-surface-2 hover:bg-line"}`}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}
