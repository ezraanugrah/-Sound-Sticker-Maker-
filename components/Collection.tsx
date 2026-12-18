"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Download, Plus, Send, Smartphone, Sparkles, Trash2, Volume2, VolumeX } from "lucide-react";
import { playFile, stopFile } from "@/lib/audio";
import { ANDROID_APP_URL, exportPack, fileNameOf, isAndroidApp, native, packBlocker, saveFile, type WhatsAppApp } from "@/lib/bridge";
import { LIMITS } from "@/lib/limits";
import { currentIdentifier, exportIdentifier } from "@/lib/packfill";
import { createPack, deletePack, deleteSticker, listStickers, markPackSent, updatePack, type PackRecord, type StickerRecord } from "@/lib/store";
import { t } from "@/lib/strings";
import { useObjectUrl } from "./hooks";
import { Button, Card, More, NO_IMAGE_MENU, Notice, ProgressBar } from "./ui";

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));
const inputClass = "min-h-11 w-full rounded-xl border border-line bg-surface-2 px-3 text-[15px] outline-none transition focus:border-brand";

/** A button that only acts on the second tap, so nothing is deleted by accident. */
function ConfirmButton({ label, onConfirm, icon = true }: { label: string; onConfirm: () => void; icon?: boolean }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(timer);
  }, [armed]);
  return (
    <button
      type="button"
      aria-label={armed ? t.common.confirm : label}
      title={label}
      onClick={() => (armed ? onConfirm() : setArmed(true))}
      className={`inline-flex min-h-10 flex-none items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 text-sm font-semibold transition ${armed ? "bg-danger text-black" : "text-muted hover:text-danger"}`}
    >
      {icon && <Trash2 size={16} />}
      {armed ? t.common.confirm : icon ? null : label}
    </button>
  );
}

function StickerCard({ sticker, onDelete, onError }: { sticker: StickerRecord; onDelete: () => void; onError: (message: string) => void }) {
  const url = useObjectUrl(sticker.image);
  // In the Android app a download makes no sound and opens nothing, so the card says where the files went.
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 5000);
    return () => clearTimeout(timer);
  }, [saved]);
  const download = async () => {
    const failure = (await saveFile(sticker.image, fileNameOf(sticker.name, "webp"))) ?? (sticker.sound ? await saveFile(sticker.sound, fileNameOf(sticker.name, "opus")) : null);
    if (failure) onError(failure);
    else if (isAndroidApp()) setSaved(true);
  };
  return (
    <li className="rounded-2xl bg-surface-2 p-2" data-testid="sticker-card">
      <button
        type="button"
        aria-label={t.stickers.play(sticker.name)}
        disabled={!sticker.sound}
        onClick={() => sticker.sound && playFile(sticker.sound)}
        onContextMenu={(event) => event.preventDefault()}
        className={`relative block aspect-square w-full overflow-hidden rounded-xl bg-black ${NO_IMAGE_MENU}`}
      >
        {url && <img src={url} alt="" draggable={false} className="pointer-events-none size-full object-cover" />}
        <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-xs text-white backdrop-blur">
          {sticker.sound ? <Volume2 size={12} /> : <VolumeX size={12} />}
          {sticker.soundMs !== null ? t.common.seconds(sticker.soundMs / 1000) : t.stickers.silent}
        </span>
      </button>
      <p className="mt-2 truncate px-1 text-sm">
        <span className="mr-1">{sticker.emojis.join("")}</span>
        {sticker.name}
      </p>
      <div className="flex items-center justify-between">
        <button type="button" aria-label={`${t.common.download} ${sticker.name}`} onClick={download} className="grid size-10 place-items-center rounded-xl text-muted hover:text-fg">
          {saved ? <Check size={16} className="text-success" /> : <Download size={16} />}
        </button>
        <ConfirmButton label={`${t.common.delete} ${sticker.name}`} onConfirm={onDelete} />
      </div>
      {saved && (
        <p role="status" className="px-1 pb-1 text-xs text-success">
          {t.result.downloaded}
        </p>
      )}
    </li>
  );
}

type Answer = { tone: "success" | "warn" | "error" | "info"; text: string; details?: string[] };

/**
 * Sends a category to WhatsApp. Only rendered inside the Android app; every message shown comes from a real answer.
 * The button works whenever the category holds a sticker: a category WhatsApp already has goes in again as a fresh
 * pack, so the newest stickers arrive at once (see exportIdentifier).
 */
function ExportPanel({ pack, stickers, onSent }: { pack: PackRecord; stickers: StickerRecord[]; onSent: (pack: PackRecord) => void }) {
  const [apps, setApps] = useState<WhatsAppApp[] | null>(null);
  const [added, setAdded] = useState<Record<string, boolean | null>>({});
  const [progress, setProgress] = useState<number | null>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [log, setLog] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setApps((await native.getWhatsAppInfo()).apps);
      const { statuses } = await native.getPackStatus({ identifier: currentIdentifier(pack) });
      setAdded(Object.fromEntries(statuses.map((status) => [status.package, status.added])));
    } catch (problem) {
      setApps([]);
      setAnswer({ tone: "error", text: t.export.failed, details: [messageOf(problem)] });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pack.id, pack.waId]);

  useEffect(() => {
    setAnswer(null);
    void refresh();
    // WhatsApp may have added or removed the pack while this app was in the background.
    const onVisible = () => document.visibilityState === "visible" && void refresh();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [refresh]);

  const blocker = packBlocker(stickers.length);
  const installed = (apps ?? []).filter((app) => app.installed);

  const send = async (app: WhatsAppApp) => {
    const { identifier, replaces } = exportIdentifier(pack, added[app.package] ?? null);
    setAnswer(null);
    setProgress(0);
    let addedNow = false;
    try {
      const { problems, result } = await exportPack(pack, stickers, identifier, app.package, (done, total) => setProgress(done / total));
      if (problems.length > 0 || !result) setAnswer({ tone: "error", text: t.export.blocked, details: problems });
      else if (result.status === "added") {
        addedNow = true;
        // WhatsApp now has the newest stickers under the new identifier; the old one is no longer served.
        if (replaces) await native.removePack({ identifier: replaces }).catch(() => undefined);
        setAnswer({ tone: "success", text: replaces ? t.export.replaced(app.label) : t.export.added(app.label) });
        onSent(await markPackSent(pack, identifier));
      } else if (result.status === "rejected") setAnswer({ tone: "error", text: t.export.rejected(app.label), details: [result.error ?? ""] });
      else if (result.status === "cancelled") setAnswer({ tone: "warn", text: t.export.cancelled(app.label) });
      else setAnswer({ tone: "error", text: t.export.unavailable(app.label), details: result.error ? [result.error] : undefined });
    } catch (problem) {
      setAnswer({ tone: "error", text: t.export.failed, details: [messageOf(problem)] });
    } finally {
      // A fresh pack WhatsApp did not take is not kept: the one WhatsApp already has stays as it was.
      if (replaces && !addedNow) await native.removePack({ identifier }).catch(() => undefined);
      setProgress(null);
      void refresh();
    }
  };

  return (
    <Card>
      <h3 className="mb-3 flex items-center gap-2 text-base font-semibold">
        <Send size={18} className="text-brand-soft" />
        {t.export.title}
      </h3>
      <div className="grid grid-cols-1 gap-3">
        {apps === null && <p className="text-sm text-muted">{t.export.checking}</p>}
        {apps !== null && installed.length === 0 && <Notice tone="warn">{t.export.notInstalled}</Notice>}
        {blocker && installed.length > 0 && <Notice>{blocker}</Notice>}
        {installed.map((app) => {
          const state = added[app.package];
          return (
            <div key={app.package} className="grid grid-cols-1 gap-2">
              {!app.newEnough && <Notice tone="warn">{t.export.tooOld(app.label, app.version, LIMITS.whatsappMinVersion)}</Notice>}
              <Button disabled={blocker !== null || progress !== null} onClick={() => send(app)} data-testid={`export-${app.package}`}>
                <Send size={18} />
                {t.export.button(app.label)}
              </Button>
              <p className="text-xs text-muted">
                {state === true ? t.export.inWhatsApp(app.label) : state === false ? t.export.notYet(app.label) : t.export.unknown(app.label)}
                {app.version ? ` · ${app.label} ${app.version}` : ""}
              </p>
            </div>
          );
        })}
        {progress !== null && <ProgressBar value={progress} label={t.export.preparing} />}
        {!blocker && installed.length > 0 && stickers.length < LIMITS.stickersMin && (
          <p className="text-xs leading-relaxed text-muted" data-testid="export-padded">
            {t.export.padded}
          </p>
        )}
        {answer && (
          <Notice tone={answer.tone}>
            <p data-testid="export-answer">{answer.text}</p>
            {answer.details && (
              <ul className="mt-1 list-disc pl-5">
                {answer.details.map((line) => (
                  <li key={line} className="break-words">
                    {line}
                  </li>
                ))}
              </ul>
            )}
          </Notice>
        )}
        {installed.length > 0 && <p className="text-xs leading-relaxed text-muted">{t.export.rollout}</p>}

        <details
          className="rounded-2xl bg-surface-2/60 px-3 py-2 text-sm"
          onToggle={(event) => {
            if (event.currentTarget.open) void native.getAccessLog().then((result) => setLog(result.text), () => setLog(""));
          }}
        >
          <summary className="cursor-pointer py-1 font-semibold">{t.log.title}</summary>
          <p className="mt-1 text-xs text-muted">{t.log.hint}</p>
          <pre className="mt-2 max-h-56 select-text overflow-auto whitespace-pre-wrap break-words rounded-xl bg-canvas p-3 text-xs">{log?.trim() ? log : t.log.empty}</pre>
          <div className="mt-2 flex gap-2">
            <Button variant="secondary" small onClick={() => void navigator.clipboard?.writeText(log ?? "").catch(() => undefined)}>
              {t.common.copy}
            </Button>
            <Button variant="ghost" small onClick={() => void native.clearAccessLog().then(() => setLog(""))}>
              {t.common.clear}
            </Button>
          </div>
        </details>
      </div>
    </Card>
  );
}

export default function Collection({
  platform,
  packs,
  activeId,
  onActive,
  onChanged,
  onCreate,
  refreshKey,
}: {
  platform: "web" | "android" | null;
  packs: PackRecord[];
  activeId: string | null;
  onActive: (packId: string) => void;
  /** Tells the app that packs or stickers changed. */
  onChanged: () => void;
  onCreate: () => void;
  refreshKey: number;
}) {
  const pack = packs.find((p) => p.id === activeId) ?? packs[0] ?? null;
  const [stickers, setStickers] = useState<StickerRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [publisher, setPublisher] = useState("");

  const packId = pack?.id ?? null;
  useEffect(() => {
    let current = true;
    if (!packId) return setStickers([]);
    listStickers(packId).then(
      (list) => current && setStickers(list),
      (problem) => current && setError(messageOf(problem)),
    );
    return () => {
      current = false;
    };
  }, [packId, refreshKey]);

  useEffect(() => {
    setName(pack?.name ?? "");
    setPublisher(pack?.publisher ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packId, pack?.name, pack?.publisher]);

  useEffect(() => stopFile, []);

  const guard = (work: () => Promise<unknown>) => {
    setError(null);
    void work().then(onChanged, (problem) => setError(messageOf(problem)));
  };

  const commit = () => {
    if (!pack) return;
    const next = { ...pack, name: name.trim() || t.stickers.untitled, publisher: publisher.trim() || pack.publisher };
    if (next.name !== pack.name || next.publisher !== pack.publisher) guard(() => updatePack(next));
  };

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="group" aria-label={t.stickers.categories} data-testid="categories">
        <span className="flex-none text-sm font-semibold text-muted">{t.stickers.categories}</span>
        {packs.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={p.id === pack?.id}
            onClick={() => onActive(p.id)}
            className={`min-h-10 max-w-[60vw] flex-none truncate rounded-full px-4 text-sm font-semibold transition ${p.id === pack?.id ? "bg-brand text-white" : "bg-surface text-muted hover:text-fg"}`}
          >
            {p.name}
          </button>
        ))}
        <button
          type="button"
          onClick={() => guard(async () => onActive((await createPack(`${t.stickers.newPack} ${packs.length + 1}`)).id))}
          className="inline-flex min-h-10 flex-none items-center gap-1.5 rounded-full border border-dashed border-line px-4 text-sm font-semibold text-muted hover:text-fg"
        >
          <Plus size={16} />
          {t.stickers.newPack}
        </button>
      </div>

      {error && <Notice tone="error">{error}</Notice>}

      {pack && (
        // Side by side on a wide screen: the stickers, and next to them the way to WhatsApp. On a phone the way to
        // WhatsApp comes first, so a category can be sent the moment it holds a sticker.
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
          <Card className="lg:col-start-1 lg:row-start-1">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted" data-testid="pack-count">
                {t.stickers.count(stickers.length)}
              </p>
              <ConfirmButton
                icon={false}
                label={t.stickers.deletePack}
                onConfirm={() =>
                  guard(async () => {
                    await deletePack(pack.id);
                    // WhatsApp must stop being offered a pack that no longer exists.
                    if (platform === "android") await native.removePack({ identifier: currentIdentifier(pack) });
                  })
                }
              />
            </div>

            {stickers.length === 0 ? (
              <div className="mt-4 grid grid-cols-1 justify-items-center gap-3 rounded-2xl border border-dashed border-line px-4 py-8 text-center">
                <p className="text-sm text-muted">{t.stickers.empty}</p>
                <Button small onClick={onCreate}>
                  <Sparkles size={16} />
                  {t.stickers.createOne}
                </Button>
              </div>
            ) : (
              <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4">
                {stickers.map((sticker) => (
                  <StickerCard key={sticker.id} sticker={sticker} onError={setError} onDelete={() => guard(() => deleteSticker(sticker))} />
                ))}
              </ul>
            )}
            <div className="mt-4">
              <More label={t.stickers.rename} testId="pack-names">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="grid grid-cols-1 gap-1 text-sm">
                    <span className="text-muted">{t.stickers.packName}</span>
                    <input className={inputClass} value={name} maxLength={60} onChange={(event) => setName(event.target.value)} onBlur={commit} onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()} />
                  </label>
                  <label className="grid grid-cols-1 gap-1 text-sm">
                    <span className="text-muted">{t.stickers.publisher}</span>
                    <input className={inputClass} value={publisher} maxLength={60} onChange={(event) => setPublisher(event.target.value)} onBlur={commit} onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()} />
                  </label>
                </div>
              </More>
            </div>
          </Card>

          {platform === "android" && (
            <div className="row-start-1 lg:col-start-2">
              <ExportPanel pack={pack} stickers={stickers} onSent={onChanged} />
            </div>
          )}
          {platform === "web" && (
            <Card className="lg:col-start-2 lg:row-start-1">
              <h3 className="mb-2 flex items-center gap-2 text-base font-semibold">
                <Smartphone size={18} className="text-brand-soft" />
                {t.export.title}
              </h3>
              <p className="text-sm leading-relaxed text-muted">{t.export.webOnly}</p>
              <a href={ANDROID_APP_URL} target="_blank" rel="noreferrer" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-2xl bg-surface-2 px-4 text-sm font-semibold hover:bg-line">
                <Download size={16} />
                {t.export.getApp}
              </a>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
