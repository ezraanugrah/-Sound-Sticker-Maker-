"use client";

import { useEffect, useState } from "react";
import { CircleAlert, CircleCheck, Download, FolderOpen, Play, Plus, Save, Smartphone, Square, VolumeX } from "lucide-react";
import { playFile, stopFile } from "@/lib/audio";
import { ANDROID_APP_URL, fileNameOf, isAndroidApp, saveFile } from "@/lib/bridge";
import { LIMITS } from "@/lib/limits";
import { createPack, listStickers, newId, saveSticker, type PackRecord } from "@/lib/store";
import { t } from "@/lib/strings";
import type { Draft, DraftPart } from "./Editor";
import EmojiPicker from "./EmojiPicker";
import { useObjectUrl } from "./hooks";
import { Button, Card, More, NO_IMAGE_MENU, Notice } from "./ui";

const NEW_PACK = "__new__";
const inputClass = "min-h-12 w-full rounded-2xl border border-line bg-surface-2 px-4 text-[15px] outline-none transition focus:border-brand";

/** One finished sticker, playing as WhatsApp will show it, with a button to hear its sound. */
function PartView({ part, name, badge, playing, onToggle }: { part: DraftPart; name: string; badge: string | null; playing: boolean; onToggle: () => void }) {
  const url = useObjectUrl(part.image);
  return (
    <div className="min-w-0">
      <div className={`relative aspect-square overflow-hidden rounded-3xl bg-black ring-1 ring-line ${NO_IMAGE_MENU}`} onContextMenu={(event) => event.preventDefault()}>
        {url && <img src={url} alt={name} draggable={false} data-testid="result-image" className="pointer-events-none size-full object-cover" />}
        {badge && <span className="absolute left-2 top-2 rounded-full bg-black/65 px-2 py-0.5 text-xs font-semibold text-white backdrop-blur">{badge}</span>}
      </div>
      {part.sound ? (
        <Button variant="secondary" small className="mt-3 w-full" onClick={onToggle} data-testid="result-play" aria-label={badge ? `${playing ? t.result.stopSound : t.result.playSound} ${badge}` : undefined}>
          {playing ? <Square size={15} /> : <Play size={15} />}
          {!badge && (playing ? t.result.stopSound : t.result.playSound)}
        </Button>
      ) : (
        badge && (
          <p className="mt-3 flex min-h-10 items-center justify-center gap-1.5 text-xs text-muted">
            <VolumeX size={14} />
            {t.stickers.silent}
          </p>
        )
      )}
    </div>
  );
}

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
  const { parts } = draft;
  const many = parts.length > 1;
  const [name, setName] = useState(draft.suggestedName);
  const [emojis, setEmojis] = useState<string[]>(["😀"]);
  const [packChoice, setPackChoice] = useState(packs[0]?.id ?? NEW_PACK);
  const [newPackName, setNewPackName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<{ packId: string; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [playingPart, setPlayingPart] = useState<number | null>(null);

  useEffect(() => stopFile, []);

  const problems = parts.flatMap((part, index) => part.problems.map((problem) => (many ? `${t.create.part(index + 1, parts.length)}: ${problem}` : problem)));
  const ok = problems.length === 0;
  const finalName = name.trim() || t.result.defaultName;
  const nameOf = (index: number) => (many ? t.result.numbered(finalName, index + 1) : finalName);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const pack = packs.find((p) => p.id === packChoice) ?? (await createPack(newPackName.trim() || t.stickers.defaultPack));
      const existing = await listStickers(pack.id);
      const free = LIMITS.stickersMax - existing.length;
      if (free <= 0) throw new Error(t.result.packFull(pack.name, LIMITS.stickersMax));
      if (free < parts.length) throw new Error(t.result.packNoRoom(pack.name, free, parts.length));
      const now = Date.now();
      for (const [index, part] of parts.entries()) {
        await saveSticker({
          id: newId("st"),
          packId: pack.id,
          name: nameOf(index),
          emojis,
          image: part.image,
          sound: part.sound,
          durationMs: part.sticker.durationMs,
          soundMs: part.soundFacts?.durationMs ?? null,
          // A millisecond apart, so the stickers of one clip keep their order in the pack.
          createdAt: now + index,
        });
      }
      // Ask the browser not to clear the collection when the device runs low on space.
      void navigator.storage?.persist?.().catch(() => false);
      setSaved({ packId: pack.id, text: t.result.saved(pack.name, existing.length + parts.length) });
      onSaved();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : String(problem));
      // A pack may have been created, or some of the stickers saved, before the failure.
      onSaved();
    } finally {
      setSaving(false);
    }
  };

  const download = async () => {
    setNote(null);
    setError(null);
    for (const [index, part] of parts.entries()) {
      const failure = (await saveFile(part.image, fileNameOf(nameOf(index), "webp"))) ?? (part.sound ? await saveFile(part.sound, fileNameOf(nameOf(index), "opus")) : null);
      if (failure) return setError(failure);
    }
    if (isAndroidApp()) setNote(t.result.downloaded);
  };

  const toggleSound = (index: number) => {
    const sound = parts[index]!.sound;
    if (!sound) return;
    if (playingPart === index) {
      stopFile();
      setPlayingPart(null);
    } else {
      setPlayingPart(index);
      playFile(sound, () => setPlayingPart((current) => (current === index ? null : current)));
    }
  };

  return (
    <Card className="animate-pop border-brand/40">
      <h2 className="mb-4 text-lg font-semibold">{many ? t.result.titleMany(parts.length) : t.result.title}</h2>
      <div className="grid grid-cols-1 gap-5">
        <div className={many ? "mx-auto grid w-full max-w-[560px] grid-cols-3 gap-2 sm:gap-3" : "mx-auto w-full max-w-[200px]"}>
          {parts.map((part, index) => (
            <PartView
              key={index}
              part={part}
              name={nameOf(index)}
              badge={many ? `${index + 1}/${parts.length}` : null}
              playing={playingPart === index}
              onToggle={() => toggleSound(index)}
            />
          ))}
        </div>

        <div className="grid grid-cols-1 content-start gap-4">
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
                {problems.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
            </Notice>
          )}
          {parts.some((part) => part.lowQuality) && <Notice tone="warn" testId="result-low-quality">{t.result.lowQuality}</Notice>}

          {saved ? (
            <div className="grid grid-cols-1 gap-3">
              <Notice tone="success" testId="result-saved">{saved.text}</Notice>
              <div className="flex flex-wrap gap-2">
                <Button className="flex-1" onClick={() => onOpenPack(saved.packId)} data-testid="open-pack">
                  <FolderOpen size={18} />
                  {isAndroidApp() ? t.result.toExport : t.result.openPack}
                </Button>
                <Button variant="secondary" className="flex-1" onClick={onAnother}>
                  <Plus size={18} />
                  {t.result.another}
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {/* Which category the stickers go in is chosen right here, next to the save button. */}
              <div className="grid grid-cols-1 gap-2" data-testid="result-category">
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
              </div>
              <div className="flex flex-wrap gap-2">
                <Button className="flex-1" disabled={!ok || saving} onClick={save} data-testid="save">
                  <Save size={18} />
                  {saving ? t.result.saving : many ? t.result.saveMany(parts.length) : t.result.save}
                </Button>
                <Button variant="secondary" onClick={download} data-testid="download">
                  <Download size={18} />
                  {t.result.download}
                </Button>
              </div>
              <More label={t.result.options} testId="result-options">
                <label className="grid grid-cols-1 gap-1.5 text-sm">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="text-muted">{t.result.name}</span>
                    {many && <span className="text-xs text-muted">{t.result.nameMany}</span>}
                  </span>
                  <input className={inputClass} value={name} maxLength={60} onChange={(event) => setName(event.target.value)} />
                </label>
                <div className="grid grid-cols-1 gap-1.5 text-sm">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <span className="text-muted">{t.result.emoji}</span>
                    <span className="text-xs text-muted">{t.result.emojiHint}</span>
                  </span>
                  <EmojiPicker value={emojis} onChange={setEmojis} />
                </div>
              </More>
            </div>
          )}
          {note && <Notice tone="success">{note}</Notice>}
          {error && <Notice tone="error" testId="result-error">{error}</Notice>}
          {!isAndroidApp() && (
            <Notice testId="result-web-whatsapp">
              <p className="flex gap-2">
                <Smartphone size={18} className="mt-0.5 flex-none" />
                {t.result.webToWhatsApp}
              </p>
              <a href={ANDROID_APP_URL} target="_blank" rel="noreferrer" data-testid="result-get-app" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-2xl bg-surface-2 px-4 font-semibold text-fg hover:bg-line">
                <Download size={16} />
                {t.export.getApp}
              </a>
            </Notice>
          )}
          <More label={t.result.details} testId="result-details">
            <dl className="grid grid-cols-1 gap-2 text-sm" data-testid="result-facts">
              {parts.map((part, index) => (
                <div key={index} className={many ? "grid grid-cols-1 gap-1 border-b border-line pb-2 last:border-b-0 last:pb-0" : "grid grid-cols-1 gap-2"} data-testid="result-part">
                  {many && <p className="font-semibold">{t.create.part(index + 1, parts.length)}</p>}
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted">{t.result.sticker}</dt>
                    <dd className="text-right tabular-nums">{t.result.stickerFacts(part.sticker)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted">{t.result.sound}</dt>
                    <dd className="text-right tabular-nums">{part.soundFacts ? t.result.soundFacts(part.soundFacts) : t.result.noSound}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </More>
        </div>
      </div>
    </Card>
  );
}
