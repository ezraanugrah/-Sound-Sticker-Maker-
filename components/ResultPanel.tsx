"use client";

import { useEffect, useState } from "react";
import { CircleAlert, CircleCheck, Download, FolderOpen, Play, Plus, Save, Square } from "lucide-react";
import { playFile, stopFile } from "@/lib/audio";
import { fileNameOf, isAndroidApp, saveFile } from "@/lib/bridge";
import { LIMITS } from "@/lib/limits";
import { createPack, DEFAULT_PACK_NAME, listStickers, newId, saveSticker, type PackRecord } from "@/lib/store";
import { t } from "@/lib/strings";
import type { Draft } from "./Editor";
import EmojiPicker from "./EmojiPicker";
import { useObjectUrl } from "./hooks";
import { Button, Card, Notice } from "./ui";

const NEW_PACK = "__new__";
const inputClass = "min-h-12 w-full rounded-2xl border border-line bg-surface-2 px-4 text-[15px] outline-none transition focus:border-brand";

export default function ResultPanel({
  draft,
  packs,
  onSaved,
  onOpenPack,
  onAnother,
}: {
  draft: Draft;
  packs: PackRecord[];
  onSaved: () => void;
  onOpenPack: (packId: string) => void;
  onAnother: () => void;
}) {
  const url = useObjectUrl(draft.image);
  const [name, setName] = useState(draft.suggestedName);
  const [emojis, setEmojis] = useState<string[]>(["😀"]);
  const [packChoice, setPackChoice] = useState(packs[0]?.id ?? NEW_PACK);
  const [newPackName, setNewPackName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<{ packId: string; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [soundPlaying, setSoundPlaying] = useState(false);

  useEffect(() => stopFile, []);

  const ok = draft.problems.length === 0;
  const finalName = name.trim() || t.result.defaultName;

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const pack = packs.find((p) => p.id === packChoice) ?? (await createPack(newPackName.trim() || DEFAULT_PACK_NAME));
      const existing = await listStickers(pack.id);
      if (existing.length >= LIMITS.stickersMax) throw new Error(t.result.packFull(pack.name, LIMITS.stickersMax));
      await saveSticker({
        id: newId("st"),
        packId: pack.id,
        name: finalName,
        emojis,
        image: draft.image,
        sound: draft.sound,
        durationMs: draft.sticker.durationMs,
        soundMs: draft.soundFacts?.durationMs ?? null,
        createdAt: Date.now(),
      });
      // Ask the browser not to clear the collection when the device runs low on space.
      void navigator.storage?.persist?.().catch(() => false);
      setSaved({ packId: pack.id, text: t.result.saved(pack.name, existing.length + 1, LIMITS.stickersMin) });
      onSaved();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : String(problem));
    } finally {
      setSaving(false);
    }
  };

  const download = async () => {
    setNote(null);
    setError(null);
    const failure = (await saveFile(draft.image, fileNameOf(finalName, "webp"))) ?? (draft.sound ? await saveFile(draft.sound, fileNameOf(finalName, "opus")) : null);
    if (failure) setError(failure);
    else if (isAndroidApp()) setNote(t.result.downloaded);
  };

  const toggleSound = () => {
    if (!draft.sound) return;
    if (soundPlaying) {
      stopFile();
      setSoundPlaying(false);
    } else {
      setSoundPlaying(true);
      playFile(draft.sound, () => setSoundPlaying(false));
    }
  };

  return (
    <Card className="animate-pop border-brand/40">
      <h2 className="mb-4 text-lg font-semibold">{t.result.title}</h2>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-[200px_minmax(0,1fr)]">
        <div className="mx-auto w-full max-w-[200px]">
          <div className="aspect-square overflow-hidden rounded-3xl bg-black ring-1 ring-line">
            {url && <img src={url} alt={finalName} data-testid="result-image" className="size-full object-cover" />}
          </div>
          {draft.sound && (
            <Button variant="secondary" small className="mt-3 w-full" onClick={toggleSound}>
              {soundPlaying ? <Square size={15} /> : <Play size={15} />}
              {soundPlaying ? t.result.stopSound : t.result.playSound}
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 content-start gap-4">
          <dl className="grid grid-cols-1 gap-2 text-sm" data-testid="result-facts">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">{t.result.sticker}</dt>
              <dd className="text-right tabular-nums">{t.result.stickerFacts(draft.sticker)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">{t.result.sound}</dt>
              <dd className="text-right tabular-nums">{draft.soundFacts ? t.result.soundFacts(draft.soundFacts) : t.result.noSound}</dd>
            </div>
          </dl>

          {ok ? (
            <p className="flex items-center gap-2 text-sm font-semibold text-success" data-testid="result-ok">
              <CircleCheck size={18} />
              {t.result.passes}
            </p>
          ) : (
            <Notice tone="error">
              <p className="mb-1 flex items-center gap-2 font-semibold">
                <CircleAlert size={18} />
                {t.result.refused}
              </p>
              <ul className="list-disc pl-5">
                {draft.problems.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
            </Notice>
          )}
          {draft.lowQuality && <Notice tone="warn">{t.result.lowQuality}</Notice>}

          {saved ? (
            <div className="grid grid-cols-1 gap-3">
              <Notice tone="success">{saved.text}</Notice>
              <div className="flex flex-wrap gap-2">
                <Button className="flex-1" onClick={() => onOpenPack(saved.packId)}>
                  <FolderOpen size={18} />
                  {t.result.openPack}
                </Button>
                <Button variant="secondary" className="flex-1" onClick={onAnother}>
                  <Plus size={18} />
                  {t.result.another}
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              <label className="grid grid-cols-1 gap-1.5 text-sm">
                <span className="text-muted">{t.result.name}</span>
                <input className={inputClass} value={name} maxLength={60} onChange={(event) => setName(event.target.value)} />
              </label>
              <div className="grid grid-cols-1 gap-1.5 text-sm">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="text-muted">{t.result.emoji}</span>
                  <span className="text-xs text-muted">{t.result.emojiHint}</span>
                </span>
                <EmojiPicker value={emojis} onChange={setEmojis} />
              </div>
              <label className="grid grid-cols-1 gap-1.5 text-sm">
                <span className="text-muted">{t.result.pack}</span>
                <select className={inputClass} value={packChoice} onChange={(event) => setPackChoice(event.target.value)}>
                  {packs.map((pack) => (
                    <option key={pack.id} value={pack.id}>
                      {pack.name}
                    </option>
                  ))}
                  <option value={NEW_PACK}>{t.result.newPack}</option>
                </select>
              </label>
              {packChoice === NEW_PACK && (
                <input className={inputClass} value={newPackName} maxLength={60} placeholder={t.result.newPackName} aria-label={t.result.newPackName} onChange={(event) => setNewPackName(event.target.value)} />
              )}
              <div className="flex flex-wrap gap-2">
                <Button className="flex-1" disabled={!ok || saving} onClick={save} data-testid="save">
                  <Save size={18} />
                  {saving ? t.result.saving : t.result.save}
                </Button>
                <Button variant="secondary" onClick={download}>
                  <Download size={18} />
                  {t.result.download}
                </Button>
              </div>
            </div>
          )}
          {note && <Notice tone="success">{note}</Notice>}
          {error && <Notice tone="error">{error}</Notice>}
        </div>
      </div>
    </Card>
  );
}
