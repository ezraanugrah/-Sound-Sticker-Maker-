/**
 * Every sentence the app shows, in one place and in every language the app speaks. To add a language, copy `en` into
 * a new object of type Strings and add it to LANGUAGES: the compiler then lists whatever is missing.
 */

import { INPUT } from "./limits";

const MB = 1024 * 1024;
const kb = (bytes: number) => `${Math.ceil(bytes / 1024)} KB`;
/** Megabytes rounded up to a tenth, so a file a little over a limit never reads as being exactly on it. */
const tenthUp = (bytes: number) => (Math.ceil((bytes / MB) * 10) / 10).toFixed(1);
const videoLimitMb = INPUT.videoMaxBytes / MB;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

export const en = {
  appName: "Sound Sticker Maker",
  tabs: { create: "Create", stickers: "My Stickers" },
  footer: "Your video and audio stay on this device. No account, no ads, no watermark.",
  language: "Language",
  unsupported: {
    webp: "This browser cannot create WebP stickers. Use Chrome, Edge or Firefox, or the Android app.",
    opus: "This browser cannot encode sticker sounds, so stickers made here will be silent. Use a recent Chrome, Edge or Firefox, or the Android app.",
    storage: "This browser is not letting the app keep stickers (private browsing?). You can still create and download them.",
  },
  common: {
    cancel: "Cancel",
    download: "Download",
    delete: "Delete",
    confirm: "Tap again to confirm",
    copy: "Copy",
    copied: "Copied",
    clear: "Clear",
    seconds: (n: number) => `${n.toFixed(1)} s`,
    times: (n: number) => `${n.toFixed(1)}×`,
  },

  /** The control that chooses a part of a video or of a sound. */
  clip: {
    startsAt: "Starts at",
    length: "Length",
    start: (name: string) => `${name} start`,
    range: (from: string, to: string) => `${from} to ${to}`,
    earlier: (name: string) => `${name}: start 0.1 second earlier`,
    later: (name: string) => `${name}: start 0.1 second later`,
  },

  video: {
    title: "Video",
    hint: "The moving picture of your sticker",
    pick: "Choose a video",
    pickHint: `From your device, up to ${videoLimitMb} MB. It is not uploaded anywhere.`,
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
    lengthHint: (max: number, one: number) => `Up to ${max.toFixed(1)} s. Anything over ${one.toFixed(1)} s becomes several stickers, because WhatsApp allows 10 s per sticker.`,
    series: (parts: number, seconds: number) =>
      `WhatsApp allows at most 10 seconds per sticker, so this clip becomes ${parts} stickers of ${seconds.toFixed(1)} s each, to be sent one after another.`,
    cannotPlay: "This browser cannot play that video. Try an MP4 (H.264) or WebM file.",
    noPicture: "That file has no picture. Choose a video file.",
    noLength: "The length of that video could not be read.",
    tooSlow: "That video did not open. Try again, or choose another video.",
    tooBig: (bytes: number, limit: number) => `That video is ${tenthUp(bytes)} MB. The limit is ${limit / MB} MB: choose a shorter video, or trim it first.`,
    cannotSeek: "The video could not be read at that position.",
  },

  sound: {
    title: "Sound",
    hint: "What plays when the sticker is tapped",
    pick: "Choose a sound",
    pickHint: "MP3, M4A, WAV or OGG from your device. A video works too: its sound is used.",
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
    cannotRead: "The sound of that file could not be read. Try MP3, M4A, WAV, OGG, or a video that has sound.",
    empty: "That audio file is empty.",
  },

  create: {
    title: "Create",
    button: "Create sticker",
    buttonMany: (n: number) => `Create ${n} stickers`,
    reset: "Reset",
    needVideo: "Choose a video first.",
    summary: (seconds: number, fps: number, frames: number) => `${seconds.toFixed(1)} s · ${fps} fps · ${frames} frames`,
    summaryMany: (parts: number, seconds: number, fps: number) => `${parts} stickers × ${seconds.toFixed(1)} s · ${fps} fps`,
    withSound: (seconds: number) => `sound ${seconds.toFixed(1)} s`,
    silent: "no sound",
    part: (index: number, total: number) => `Sticker ${index} of ${total}`,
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
    titleMany: (n: number) => `Your ${n} stickers`,
    passes: "Passes WhatsApp's rules",
    refused: "WhatsApp would refuse this sticker:",
    sticker: "Sticker",
    sound: "Sound",
    noSound: "None (silent sticker)",
    stickerFacts: (f: { bytes: number; frames: number; durationMs: number }) => `512 × 512 · ${f.frames} frames · ${secs(f.durationMs)} · ${kb(f.bytes)} of 500 KB`,
    soundFacts: (f: { bytes: number; durationMs: number }) => `${secs(f.durationMs)} · ${kb(f.bytes)} of 256 KB`,
    lowQuality: "To fit in 500 KB the picture had to be compressed heavily. A shorter clip or lower smoothness will look sharper.",
    name: "Name",
    nameMany: "Each sticker gets this name and its number.",
    numbered: (name: string, index: number) => `${name} ${index}`,
    defaultName: "Sticker",
    emoji: "Emoji",
    emojiHint: "1 to 3. WhatsApp uses them to find the sticker.",
    pack: "Pack",
    newPack: "New pack…",
    newPackName: "Name of the new pack",
    packFull: (name: string, max: number) => `"${name}" already has ${max} stickers, the most WhatsApp allows. Choose another pack.`,
    packNoRoom: (name: string, free: number, needed: number) => `"${name}" has room for ${free} more, and these are ${plural(needed, "sticker")}. Choose another pack.`,
    save: "Save Sticker",
    saveMany: (n: number) => `Save ${n} stickers`,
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
    defaultPack: "My Sound Stickers",
    defaultPublisher: "Me",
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

/** Indonesian writes decimals with a comma. */
const koma = (n: number, digits = 1) => n.toFixed(digits).replace(".", ",");
const dtk = (ms: number) => `${koma(ms / 1000)} dtk`;

export const id: Strings = {
  appName: "Sound Sticker Maker",
  tabs: { create: "Buat", stickers: "Stikerku" },
  footer: "Video dan audiomu tetap di perangkat ini. Tanpa akun, tanpa iklan, tanpa watermark.",
  language: "Bahasa",
  unsupported: {
    webp: "Browser ini tidak bisa membuat stiker WebP. Pakai Chrome, Edge, atau Firefox, atau aplikasi Android-nya.",
    opus: "Browser ini tidak bisa membuat file suara stiker, jadi stiker yang dibuat di sini tidak bersuara. Pakai Chrome, Edge, atau Firefox versi terbaru, atau aplikasi Android-nya.",
    storage: "Browser ini tidak mengizinkan aplikasi menyimpan stiker (mode penyamaran?). Kamu tetap bisa membuat dan mengunduhnya.",
  },
  common: {
    cancel: "Batal",
    download: "Unduh",
    delete: "Hapus",
    confirm: "Ketuk lagi untuk memastikan",
    copy: "Salin",
    copied: "Tersalin",
    clear: "Bersihkan",
    seconds: (n) => `${koma(n)} dtk`,
    times: (n) => `${koma(n)}×`,
  },

  clip: {
    startsAt: "Mulai dari",
    length: "Panjang",
    start: (name) => `Awal ${name.toLowerCase()}`,
    range: (from, to) => `${from} sampai ${to}`,
    earlier: (name) => `${name}: mulai 0,1 detik lebih awal`,
    later: (name) => `${name}: mulai 0,1 detik lebih akhir`,
  },

  video: {
    title: "Video",
    hint: "Gambar bergerak untuk stikermu",
    pick: "Pilih video",
    pickHint: `Dari perangkatmu, paling besar ${videoLimitMb} MB. Tidak diunggah ke mana pun.`,
    loading: "Membuka video…",
    change: "Ganti video",
    zoom: "Perbesar",
    drag: "Geser untuk mengatur posisi",
    clipName: "Potongan video",
    smoothness: "Kehalusan gerak",
    auto: "Otomatis",
    fps: (n) => `${n} fps`,
    muted: "Suara asli video tidak pernah dipakai.",
    play: "Putar pratinjau",
    pause: "Jeda pratinjau",
    lengthHint: (max, one) => `Bisa sampai ${koma(max)} dtk. Di atas ${koma(one)} dtk dibuat menjadi beberapa stiker, karena WhatsApp membatasi satu stiker 10 detik.`,
    series: (parts, seconds) =>
      `WhatsApp membatasi satu stiker paling lama 10 detik, jadi potongan ini dibuat menjadi ${parts} stiker berurutan, masing-masing ${koma(seconds)} dtk, untuk dikirim satu per satu.`,
    cannotPlay: "Browser ini tidak bisa memutar video itu. Coba file MP4 (H.264) atau WebM.",
    noPicture: "File itu tidak berisi gambar. Pilih file video.",
    noLength: "Panjang video itu tidak terbaca.",
    tooSlow: "Video itu tidak terbuka. Coba lagi, atau pilih video lain.",
    tooBig: (bytes, limit) => `Video itu ${tenthUp(bytes).replace(".", ",")} MB. Batasnya ${limit / MB} MB: pilih video yang lebih pendek, atau potong dulu.`,
    cannotSeek: "Video tidak terbaca pada posisi itu.",
  },

  sound: {
    title: "Suara",
    hint: "Yang berbunyi saat stiker diketuk",
    pick: "Pilih suara",
    pickHint: "MP3, M4A, WAV, atau OGG dari perangkatmu. File video juga bisa: suaranya yang dipakai.",
    loading: "Membuka suara…",
    change: "Ganti suara",
    remove: "Hapus suara",
    clipName: "Potongan suara",
    delay: "Hening sebelum suara",
    volume: "Volume",
    play: "Putar suara",
    stop: "Berhenti",
    none: "Tidak wajib. Tanpa suara, stikernya senyap.",
    tooLong: (minutes) => `Audio itu lebih dari ${minutes} menit. Potong dulu, lalu pilih lagi.`,
    tooBig: (mb) => `File itu lebih dari ${mb} MB, terlalu besar untuk dibuka perangkat ini sekaligus.`,
    cannotRead: "Suara file itu tidak terbaca. Coba MP3, M4A, WAV, OGG, atau video yang ada suaranya.",
    empty: "File audio itu kosong.",
  },

  create: {
    title: "Buat",
    button: "Buat stiker",
    buttonMany: (n) => `Buat ${n} stiker`,
    reset: "Ulang dari awal",
    needVideo: "Pilih video dulu.",
    summary: (seconds, fps, frames) => `${koma(seconds)} dtk · ${fps} fps · ${frames} gambar`,
    summaryMany: (parts, seconds, fps) => `${parts} stiker × ${koma(seconds)} dtk · ${fps} fps`,
    withSound: (seconds) => `suara ${koma(seconds)} dtk`,
    silent: "tanpa suara",
    part: (index, total) => `Stiker ${index} dari ${total}`,
    frames: "Membaca video",
    fit: "Menyesuaikan ke 500 KB",
    sound: "Membuat file suara",
    check: "Memeriksa hasil",
    tooDetailed: "Gambar potongan ini terlalu rumit untuk masuk batas 500 KB dari WhatsApp. Pendekkan potongannya atau turunkan kehalusan gerak.",
    noWebp: "Browser ini tidak bisa membuat gambar WebP. Pakai Chrome, Edge, atau aplikasi Android-nya.",
    noIcon: "Ikon paket tidak bisa dibuat.",
    emptySound: "Suara yang dipilih kosong.",
    encoderShort: "File suara tidak selesai dibuat. Coba lagi.",
  },

  result: {
    title: "Stikermu",
    titleMany: (n) => `${n} stikermu`,
    passes: "Lolos aturan WhatsApp",
    refused: "WhatsApp akan menolak stiker ini:",
    sticker: "Stiker",
    sound: "Suara",
    noSound: "Tidak ada (stiker senyap)",
    stickerFacts: (f) => `512 × 512 · ${f.frames} gambar · ${dtk(f.durationMs)} · ${kb(f.bytes)} dari 500 KB`,
    soundFacts: (f) => `${dtk(f.durationMs)} · ${kb(f.bytes)} dari 256 KB`,
    lowQuality: "Supaya muat di 500 KB, gambarnya harus dikompres berat. Potongan yang lebih pendek atau gerak yang kurang halus akan terlihat lebih tajam.",
    name: "Nama",
    nameMany: "Tiap stiker memakai nama ini ditambah nomor urutnya.",
    numbered: (name, index) => `${name} ${index}`,
    defaultName: "Stiker",
    emoji: "Emoji",
    emojiHint: "1 sampai 3. WhatsApp memakainya untuk mencari stiker.",
    pack: "Paket",
    newPack: "Paket baru…",
    newPackName: "Nama paket baru",
    packFull: (name, max) => `"${name}" sudah berisi ${max} stiker, batas paling banyak dari WhatsApp. Pilih paket lain.`,
    packNoRoom: (name, free, needed) => `"${name}" hanya muat ${free} stiker lagi, sedangkan ini ${needed} stiker. Pilih paket lain.`,
    save: "Simpan Stiker",
    saveMany: (n) => `Simpan ${n} stiker`,
    saving: "Menyimpan…",
    saved: (pack, count, min) => (count < min ? `Tersimpan di "${pack}". ${count} dari ${min} stiker yang dibutuhkan WhatsApp.` : `Tersimpan di "${pack}" (${count} stiker).`),
    download: "Unduh file",
    downloaded: "Tersimpan di folder Download / Sound Sticker Maker.",
    openPack: "Buka paket",
    another: "Buat lagi",
    playSound: "Putar suara",
    stopSound: "Berhenti",
  },

  stickers: {
    newPack: "Paket baru",
    packName: "Nama paket",
    publisher: "Dibuat oleh",
    count: (n) => `${n} stiker`,
    empty: "Paket ini kosong. Buat stiker lalu simpan di sini.",
    createOne: "Buat stiker",
    silent: "Senyap",
    play: (name) => `Putar ${name}`,
    deletePack: "Hapus paket",
    untitled: "Paket tanpa nama",
    defaultPack: "Stiker Suaraku",
    defaultPublisher: "Saya",
  },

  export: {
    title: "Ekspor ke WhatsApp",
    button: (app) => `Ekspor ke ${app}`,
    update: (app) => `Perbarui paket di ${app}`,
    preparing: "Menyiapkan paket",
    need: (missing, min) => `WhatsApp butuh paling sedikit ${min} stiker dalam satu paket. Tambah ${missing} lagi.`,
    tooMany: (extra, max) => `WhatsApp membolehkan paling banyak ${max} stiker dalam satu paket. Hapus ${extra}.`,
    webOnly:
      "Website tidak diizinkan menyerahkan stiker ke WhatsApp, jadi langkah ini hanya ada di aplikasi Android. Stiker yang dibuat di website ini tetap berada di browser ini; untuk memasukkan stiker ke WhatsApp, buatlah di aplikasinya.",
    getApp: "Ambil aplikasi Android",
    checking: "Mencari WhatsApp…",
    notInstalled: "WhatsApp tidak terpasang di ponsel ini.",
    tooOld: (app, version, min) => `${app} ${version ?? ""} lebih lama dari ${min}, versi pertama yang bisa memutar suara stiker. Perbarui dulu, kalau tidak stikernya masuk tanpa suara.`,
    rollout: "Suara stiker butuh WhatsApp 2.26.48.10 atau lebih baru. WhatsApp masih menyalakan fitur ini akun demi akun, jadi di sebagian ponsel stiker bisa masuk tanpa suaranya.",
    inWhatsApp: (app) => `Paket ini sudah ada di ${app}.`,
    notYet: (app) => `Belum ada di ${app}.`,
    unknown: (app) => `${app} tidak memberi tahu apakah paket ini sudah ada di sana.`,
    changed: "Paket ini berubah setelah dikirim. Perbarui supaya WhatsApp mendapat versi barunya.",
    blocked: "Paket tidak dikirim, karena WhatsApp akan menolaknya:",
    added: (app) => `${app} memastikan: paket sudah ditambahkan. Buka sebuah chat, ketuk tombol stiker, lalu cari di sana.`,
    updated: "Versi baru sudah siap di ponsel ini. WhatsApp membacanya saat memuat stikermu berikutnya.",
    cancelled: (app) => `${app} ditutup tanpa menambahkan paket.`,
    rejected: (app) => `${app} menolak paket ini. Jawabannya:`,
    unavailable: (app) => `${app} tidak bisa dibuka.`,
    failed: "Ada yang salah saat mengirim paket:",
  },

  log: {
    title: "Yang sudah dibaca WhatsApp",
    hint: "Setiap kali aplikasi lain membaca stiker atau suara dari aplikasi ini, dicatat di sini. Berguna untuk melihat apakah WhatsApp mengambil suaranya.",
    empty: "Belum ada yang dibaca.",
  },

  rules: {
    notWebp: "File ini bukan Animated WebP.",
    notOpus: "Suaranya bukan file Ogg Opus.",
    wrongSize: (w, h, side) => `Gambarnya ${w} × ${h}; harus ${side} × ${side}.`,
    stickerTooBig: (bytes, max) => `Stikernya ${kb(bytes)}; batasnya ${kb(max)}.`,
    still: "Stikernya tidak bergerak.",
    frameTooShort: (ms, min) => `Satu gambar tampil ${ms} ms; paling singkat ${min} ms.`,
    animationTooLong: (ms, max) => `Animasinya ${dtk(ms)}; batasnya ${max / 1000} dtk.`,
    soundTooBig: (bytes, max) => `Suaranya ${kb(bytes)}; batasnya ${kb(max)}.`,
    soundTooLong: (ms, max) => `Suaranya ${dtk(ms)}; batasnya ${max / 1000} dtk.`,
    soundGaps: "File suara punya celah pada cap waktunya.",
    soundDamaged: "File suaranya rusak.",
  },

  storage: {
    cannotOpen: "Koleksi stiker tidak bisa dibuka.",
    cannotSave: "Koleksi stiker tidak bisa disimpan.",
    full: "Ruang penyimpanan di perangkat ini tidak cukup.",
    cannotReadFile: "File tidak terbaca.",
    cannotSaveFile: "File tidak bisa disimpan.",
  },
};

export type Language = "en" | "id";

/** Every language, with the name it calls itself. */
export const LANGUAGES: Record<Language, { name: string; strings: Strings }> = {
  id: { name: "Indonesia", strings: id },
  en: { name: "English", strings: en },
};

/**
 * The sentences of the language in use. Everything reads them through this one name at the moment it needs them, so
 * a change of language shows on the next draw of the screen.
 */
export let t: Strings = en;

export function setLanguage(language: Language) {
  t = LANGUAGES[language].strings;
}

const STORAGE_KEY = "sound-sticker-maker.language";
const isLanguage = (value: unknown): value is Language => typeof value === "string" && value in LANGUAGES;

/** The language to start in: the one chosen before on this device, else the device's own language, else English. */
export function preferredLanguage(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isLanguage(saved)) return saved;
  } catch {
    /* storage is closed (private browsing): fall through to the device's language */
  }
  for (const tag of typeof navigator === "undefined" ? [] : (navigator.languages ?? [navigator.language])) {
    const code = tag.toLowerCase().split("-")[0];
    // Android reports Indonesian as "in" on some devices.
    if (code === "in") return "id";
    if (isLanguage(code)) return code;
  }
  return "en";
}

/** Remembers the choice on this device only. */
export function rememberLanguage(language: Language) {
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    /* not being able to remember it is harmless */
  }
}
