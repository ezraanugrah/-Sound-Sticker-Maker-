import { Capacitor, registerPlugin } from "@capacitor/core";
import { LIMITS } from "./limits";
import { entryFileNames, fillPack } from "./packfill";
import { trayIcon } from "./sticker";
import { t } from "./strings";
import type { PackRecord, StickerRecord } from "./store";

/**
 * The one place where the web editor meets the platform it runs on.
 *
 * On a website there is no way to hand stickers to WhatsApp, so nothing here pretends to. In the Android app the
 * native plugin (android/.../StickerExportPlugin) stores the pack where WhatsApp can read it and asks WhatsApp to
 * add it through WhatsApp's official mechanism.
 */

export type WhatsAppPackage = "com.whatsapp" | "com.whatsapp.w4b";

export type WhatsAppApp = { package: WhatsAppPackage; label: string; installed: boolean; version: string | null; newEnough: boolean };

export type AddResult = {
  /** added: WhatsApp confirmed. cancelled: closed without a reason. rejected: WhatsApp gave a reason. unavailable: WhatsApp did not respond. */
  status: "added" | "cancelled" | "rejected" | "unavailable";
  /** WhatsApp's own words when it rejects a pack, unchanged. */
  error: string | null;
};

export interface StickerExportPlugin {
  getWhatsAppInfo(): Promise<{ apps: WhatsAppApp[] }>;
  /** Writes one file of a pack into a staging area. data is base64 without a prefix. */
  writeFile(options: { identifier: string; name: string; data: string }): Promise<void>;
  /** Checks the staged files against WhatsApp's rules and, only if all pass, makes them the pack WhatsApp can read. */
  syncPack(options: {
    identifier: string;
    name: string;
    publisher: string;
    version: string;
    trayFile: string;
    stickers: { imageFile: string; soundFile: string | null; emojis: string[]; accessibilityText: string }[];
  }): Promise<{ problems: string[] }>;
  addToWhatsApp(options: { identifier: string; package: WhatsAppPackage }): Promise<AddResult>;
  /** added is null when WhatsApp does not answer, which is different from "no". */
  getPackStatus(options: { identifier: string }): Promise<{ statuses: { package: WhatsAppPackage; added: boolean | null }[] }>;
  removePack(options: { identifier: string }): Promise<void>;
  saveToDownloads(options: { name: string; mimeType: string; data: string }): Promise<{ saved: boolean; reason: string | null }>;
  /** What other apps (WhatsApp) have read from this app's sticker provider. */
  getAccessLog(): Promise<{ text: string }>;
  clearAccessLog(): Promise<void>;
}

/** Where the Android app can be downloaded. */
export const ANDROID_APP_URL = "https://github.com/ezraanugrah/-Sound-Sticker-Maker-/releases/latest";

export const native = registerPlugin<StickerExportPlugin>("StickerExport");

/** True only inside the Android app. Export to WhatsApp exists nowhere else. */
export const isAndroidApp = () => Capacitor.getPlatform() === "android";

export function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error ?? new Error(t.storage.cannotReadFile));
    reader.readAsDataURL(blob);
  });
}

/**
 * Why a pack cannot be sent to WhatsApp yet, or null when it can. Any number from 1 to 30 can be sent: a pack of 1 or
 * 2 goes with copies of its own stickers, because WhatsApp itself refuses fewer than 3 (see fillPack).
 */
export function packBlocker(count: number): string | null {
  if (count === 0) return t.export.empty;
  if (count > LIMITS.stickersMax) return t.export.tooMany(count - LIMITS.stickersMax, LIMITS.stickersMax);
  return null;
}

/**
 * Hands a pack to WhatsApp. Only call inside the Android app.
 *
 * The pack is first written to this app's own storage and checked there against WhatsApp's rules. With [add] the app
 * then asks WhatsApp to add it and returns WhatsApp's answer; without it (the pack is already in WhatsApp) only the
 * stored version is replaced. Every answer comes from WhatsApp or from the native check; nothing is assumed.
 */
export async function exportPack(
  pack: PackRecord,
  stickers: StickerRecord[],
  target: WhatsAppPackage,
  add: boolean,
  onProgress: (done: number, total: number) => void,
): Promise<{ problems: string[]; result: AddResult | null }> {
  const blocker = packBlocker(stickers.length);
  if (blocker) return { problems: [blocker], result: null };

  const entries = fillPack(stickers).map(({ sticker, copy }) => ({ sticker, files: entryFileNames(sticker.id, copy) }));
  const files: { name: string; blob: Blob }[] = [{ name: "tray.png", blob: await trayIcon(stickers[0]!.image) }];
  for (const { sticker, files: names } of entries) {
    files.push({ name: names.image, blob: sticker.image });
    if (sticker.sound) files.push({ name: names.sound, blob: sticker.sound });
  }
  let done = 0;
  for (const file of files) {
    await native.writeFile({ identifier: pack.id, name: file.name, data: await toBase64(file.blob) });
    onProgress(++done, files.length);
  }
  const { problems } = await native.syncPack({
    identifier: pack.id,
    name: pack.name.trim() || t.stickers.untitled,
    publisher: pack.publisher.trim() || t.appName,
    version: String(pack.version),
    trayFile: "tray.png",
    stickers: entries.map(({ sticker, files: names }) => ({
      imageFile: names.image,
      soundFile: sticker.sound ? names.sound : null,
      emojis: sticker.emojis.slice(0, LIMITS.emojiMax),
      accessibilityText: sticker.name.slice(0, 120),
    })),
  });
  if (problems.length > 0) return { problems, result: null };
  return { problems: [], result: add ? await native.addToWhatsApp({ identifier: pack.id, package: target }) : null };
}

/** Saves a file for the user: a normal download on the web, the Downloads folder in the Android app. */
export async function saveFile(blob: Blob, name: string): Promise<string | null> {
  if (isAndroidApp()) {
    const { saved, reason } = await native.saveToDownloads({ name, mimeType: blob.type || "application/octet-stream", data: await toBase64(blob) });
    return saved ? null : (reason ?? t.storage.cannotSaveFile);
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return null;
}

export const blobOf = (bytes: Uint8Array, type: string) => new Blob([bytes as Uint8Array<ArrayBuffer>], { type });

/** A file name made from what the user typed, safe on every system. */
export function fileNameOf(name: string, extension: string): string {
  const base = name.normalize("NFKD").replace(/[^A-Za-z0-9 _-]+/g, "").trim().replace(/\s+/g, "-").slice(0, 40);
  return `${base || "sticker"}.${extension}`;
}
