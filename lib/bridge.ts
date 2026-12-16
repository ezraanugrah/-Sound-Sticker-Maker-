import { Capacitor, registerPlugin } from "@capacitor/core";
import { LIMITS } from "./limits";
import { trayIcon } from "./sticker";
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

export const native = registerPlugin<StickerExportPlugin>("StickerExport");

/** True only inside the Android app. Export to WhatsApp exists nowhere else. */
export const isAndroidApp = () => Capacitor.getPlatform() === "android";

export function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error ?? new Error("The file could not be read."));
    reader.readAsDataURL(blob);
  });
}

export const imageFileName = (sticker: StickerRecord) => `${sticker.id}.webp`;
export const soundFileName = (sticker: StickerRecord) => `${sticker.id}.opus`;

/** Why a pack cannot be sent to WhatsApp yet, or null when it can. */
export function packBlocker(stickers: StickerRecord[]): string | null {
  if (stickers.length < LIMITS.stickersMin) {
    const missing = LIMITS.stickersMin - stickers.length;
    return `WhatsApp needs at least ${LIMITS.stickersMin} stickers in a pack. Add ${missing} more.`;
  }
  if (stickers.length > LIMITS.stickersMax) return `WhatsApp allows at most ${LIMITS.stickersMax} stickers in a pack. Remove ${stickers.length - LIMITS.stickersMax}.`;
  return null;
}

/**
 * Hands a pack to WhatsApp. Only call inside the Android app.
 * Every answer comes from WhatsApp or from the native check; nothing is assumed to have worked.
 */
export async function exportPack(
  pack: PackRecord,
  stickers: StickerRecord[],
  target: WhatsAppPackage,
  onProgress: (done: number, total: number) => void,
): Promise<{ problems: string[]; result: AddResult | null }> {
  const blocker = packBlocker(stickers);
  if (blocker) return { problems: [blocker], result: null };

  const files: { name: string; blob: Blob }[] = [{ name: "tray.png", blob: await trayIcon(stickers[0]!.image) }];
  for (const sticker of stickers) {
    files.push({ name: imageFileName(sticker), blob: sticker.image });
    if (sticker.sound) files.push({ name: soundFileName(sticker), blob: sticker.sound });
  }
  let done = 0;
  for (const file of files) {
    await native.writeFile({ identifier: pack.id, name: file.name, data: await toBase64(file.blob) });
    onProgress(++done, files.length);
  }
  const { problems } = await native.syncPack({
    identifier: pack.id,
    name: pack.name.trim() || "Sound Stickers",
    publisher: pack.publisher.trim() || "Me",
    version: String(pack.version),
    trayFile: "tray.png",
    stickers: stickers.map((sticker) => ({
      imageFile: imageFileName(sticker),
      soundFile: sticker.sound ? soundFileName(sticker) : null,
      emojis: sticker.emojis.slice(0, LIMITS.emojiMax),
      accessibilityText: sticker.name.slice(0, 120),
    })),
  });
  if (problems.length > 0) return { problems, result: null };
  return { problems: [], result: await native.addToWhatsApp({ identifier: pack.id, package: target }) };
}

/** Saves a file for the user: a normal download on the web, the Downloads folder in the Android app. */
export async function saveFile(blob: Blob, name: string): Promise<string | null> {
  if (isAndroidApp()) {
    const { saved, reason } = await native.saveToDownloads({ name, mimeType: blob.type || "application/octet-stream", data: await toBase64(blob) });
    return saved ? null : (reason ?? "The file could not be saved.");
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
