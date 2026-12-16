/**
 * Every sentence the app shows, in one place. To translate the app, copy `en` into a new object with the same shape
 * and point `t` at it.
 */

import { INPUT } from "./limits";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const kb = (bytes: number) => `${Math.ceil(bytes / 1024)} KB`;
const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const MB = 1024 * 1024;
/** Rounded up to a tenth, so a file a little over a limit never reads as being exactly on it. */
const mb = (bytes: number) => `${(Math.ceil((bytes / MB) * 10) / 10).toFixed(1)} MB`;

export const en = {
  appName: "Sound Sticker Maker",
  tabs: { create: "Create", stickers: "My Stickers" },
  footer: "Your video and audio stay on this device. No account, no ads, no watermark.",
  unsupported: {
    webp: "This browser cannot create WebP stickers. Use Chrome, Edge or Firefox, or the Android app.",
    opus: "This browser cannot encode sticker sounds, so stickers made here will be silent. Use a recent Chrome, Edge or Firefox, or the Android app.",
    storage: "This browser is not letting the app keep stickers (private browsing?). You can still create and download them.",
  },
  common: { cancel: "Cancel", download: "Download", delete: "Delete", confirm: "Tap again to confirm", copy: "Copy", copied: "Copied", clear: "Clear" },

  video: {
    title: "Video",
    hint: "The moving picture of your sticker",
    pick: "Choose a video",
    pickHint: `From your device, up to ${INPUT.videoMaxBytes / MB} MB. It is not uploaded anywhere.`,
    loading: "Opening video…",
    change: "Change video",
    zoom: "Zoom",
    drag: "Drag to position",
    clipName: "Video clip",
    smoothness: "Smoothness",
    auto: "Auto",
    fps: (n: number) => `${n} fps`,
    muted: "The video's own sound is never used.",
    play: "Play preview",
    pause: "Pause preview",
    cannotPlay: "This browser cannot play that video. Try an MP4 (H.264) or WebM file.",
    noPicture: "That file has no picture. Choose a video file.",
    noLength: "The length of that video could not be read.",
    tooSlow: "That video did not open. Try again, or choose another video.",
    tooBig: (bytes: number, limit: number) => `That video is ${mb(bytes)}. The limit is ${limit / MB} MB: choose a shorter video, or trim it first.`,
    cannotSeek: "The video could not be read at that position.",
  },

  sound: {
    title: "Sound",
    hint: "What plays when the sticker is tapped",
    pick: "Choose a sound",
    pickHint: "MP3, M4A, WAV or OGG from your device.",
    loading: "Opening sound…",
    change: "Change sound",
    remove: "Remove sound",
    clipName: "Sound clip",
    delay: "Silence before the sound",
    volume: "Volume",
    play: "Play sound",
    stop: "Stop",
    none: "Optional. Without a sound the sticker is silent.",
    tooLong: (minutes: number) => `That audio is longer than ${minutes} minutes. Cut it shorter first, then choose it again.`,
    tooBig: (mb: number) => `That file is larger than ${mb} MB, which is more than this device can open at once.`,
    cannotRead: "This browser cannot read that audio file. Try MP3, M4A, WAV or OGG.",
    empty: "That audio file is empty.",
  },

  create: {
    title: "Create",
    button: "Create sticker",
    reset: "Reset",
    needVideo: "Choose a video first.",
    summary: (seconds: number, fps: number, frames: number) => `${seconds.toFixed(1)} s · ${fps} fps · ${frames} frames`,
    withSound: (seconds: number) => `sound ${seconds.toFixed(1)} s`,
    silent: "no sound",
    frames: "Reading the video",
    fit: "Fitting into 500 KB",
    sound: "Encoding the sound",
    check: "Checking the files",
    tooDetailed: "This clip has too much detail to fit in WhatsApp's 500 KB limit. Make it shorter or lower the smoothness.",
    noWebp: "This browser cannot create WebP pictures. Use Chrome, Edge or the Android app.",
    noIcon: "The pack icon could not be created.",
    emptySound: "The chosen sound is empty.",
    encoderShort: "The sound could not be encoded completely. Try again.",
  },

  result: {
    title: "Your sticker",
    passes: "Passes WhatsApp's rules",
    refused: "WhatsApp would refuse this sticker:",
    sticker: "Sticker",
    sound: "Sound",
    noSound: "None (silent sticker)",
    stickerFacts: (f: { bytes: number; frames: number; durationMs: number }) => `512 × 512 · ${f.frames} frames · ${secs(f.durationMs)} · ${kb(f.bytes)} of 500 KB`,
    soundFacts: (f: { bytes: number; durationMs: number }) => `${secs(f.durationMs)} · ${kb(f.bytes)} of 256 KB`,
    lowQuality: "To fit in 500 KB the picture had to be compressed heavily. A shorter clip or lower smoothness will look sharper.",
    name: "Name",
    defaultName: "Sticker",
    emoji: "Emoji",
    emojiHint: "1 to 3. WhatsApp uses them to find the sticker.",
    pack: "Pack",
    newPack: "New pack…",
    newPackName: "Name of the new pack",
    packFull: (name: string, max: number) => `"${name}" already has ${max} stickers, the most WhatsApp allows. Choose another pack.`,
    save: "Save Sticker",
    saving: "Saving…",
    saved: (pack: string, count: number, min: number) =>
      count < min ? `Saved in "${pack}". ${count} of the ${min} stickers WhatsApp needs.` : `Saved in "${pack}" (${plural(count, "sticker")}).`,
    download: "Download files",
    downloaded: "Saved to Downloads / Sound Sticker Maker.",
    openPack: "Open pack",
    another: "Make another",
    playSound: "Play sound",
    stopSound: "Stop",
  },

  stickers: {
    newPack: "New pack",
    packName: "Pack name",
    publisher: "Made by",
    count: (n: number) => plural(n, "sticker"),
    empty: "This pack is empty. Create a sticker and save it here.",
    createOne: "Create a sticker",
    silent: "Silent",
    play: (name: string) => `Play ${name}`,
    deletePack: "Delete pack",
    untitled: "Untitled pack",
  },

  export: {
    title: "Export to WhatsApp",
    button: (app: string) => `Export to ${app}`,
    update: (app: string) => `Update pack in ${app}`,
    preparing: "Preparing the pack",
    need: (missing: number, min: number) => `WhatsApp needs at least ${min} stickers in a pack. Add ${missing} more.`,
    tooMany: (extra: number, max: number) => `WhatsApp allows at most ${max} stickers in a pack. Remove ${extra}.`,
    webOnly:
      "Websites are not allowed to hand stickers to WhatsApp, so this step only exists in the Android app. Stickers made on this website stay in this browser; to put stickers into WhatsApp, make them in the app.",
    getApp: "Get the Android app",
    checking: "Looking for WhatsApp…",
    notInstalled: "WhatsApp is not installed on this phone.",
    tooOld: (app: string, version: string | null, min: string) =>
      `${app} ${version ?? ""} is older than ${min}, the first version that plays sticker sounds. Update it first, or the stickers will arrive without sound.`,
    rollout: "Sticker sounds need WhatsApp 2.26.48.10 or newer. WhatsApp is still switching the feature on account by account, so on some phones a sticker can arrive without its sound.",
    inWhatsApp: (app: string) => `This pack is in ${app}.`,
    notYet: (app: string) => `Not in ${app} yet.`,
    unknown: (app: string) => `${app} did not say whether it has this pack.`,
    changed: "This pack changed after it was sent. Update it so WhatsApp gets the new version.",
    blocked: "The pack was not sent, because WhatsApp would refuse it:",
    added: (app: string) => `${app} confirmed: the pack was added. Open a chat, tap the sticker button and look for it there.`,
    updated: "The new version is ready on this phone. WhatsApp reads it the next time it loads your stickers.",
    cancelled: (app: string) => `${app} closed without adding the pack.`,
    rejected: (app: string) => `${app} refused the pack. Its answer:`,
    unavailable: (app: string) => `${app} could not be opened.`,
    failed: "Something went wrong while sending the pack:",
  },

  log: {
    title: "What WhatsApp has read",
    hint: "Every time another app reads a sticker or a sound from this app, it is noted here. Useful to see whether WhatsApp fetched the sound.",
    empty: "Nothing has been read yet.",
  },

  rules: {
    notWebp: "The file is not an Animated WebP.",
    notOpus: "The sound is not an Ogg Opus file.",
    wrongSize: (w: number, h: number, side: number) => `The picture is ${w} × ${h}; it must be ${side} × ${side}.`,
    stickerTooBig: (bytes: number, max: number) => `The sticker is ${kb(bytes)}; the limit is ${kb(max)}.`,
    still: "The sticker does not move.",
    frameTooShort: (ms: number, min: number) => `A frame lasts ${ms} ms; the minimum is ${min} ms.`,
    animationTooLong: (ms: number, max: number) => `The animation lasts ${secs(ms)}; the limit is ${max / 1000} s.`,
    soundTooBig: (bytes: number, max: number) => `The sound is ${kb(bytes)}; the limit is ${kb(max)}.`,
    soundTooLong: (ms: number, max: number) => `The sound lasts ${secs(ms)}; the limit is ${max / 1000} s.`,
    soundGaps: "The sound file has gaps in its timestamps.",
    soundDamaged: "The sound file is damaged.",
  },

  storage: {
    cannotOpen: "The sticker collection could not be opened.",
    cannotSave: "The sticker collection could not be saved.",
    full: "There is not enough storage space on this device.",
    cannotReadFile: "The file could not be read.",
    cannotSaveFile: "The file could not be saved.",
  },
};

export type Strings = typeof en;
export const t: Strings = en;
