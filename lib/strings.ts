/**
 * Every sentence the app shows, in one place. The app speaks Indonesian only: the project owner decided that on
 * 16 Dec 2026 ("cukup gunakan bahasa indonesia saja"). Code and comments stay in English.
 */

import { INPUT } from "./limits";

const MB = 1024 * 1024;
const kb = (bytes: number) => `${Math.ceil(bytes / 1024)} KB`;
/** Indonesian writes decimals with a comma. */
const koma = (n: number, digits = 1) => n.toFixed(digits).replace(".", ",");
/** Megabytes rounded up to a tenth, so a file a little over a limit never reads as being exactly on it. */
const mb = (bytes: number) => koma(Math.ceil((bytes / MB) * 10) / 10);
const dtk = (ms: number) => `${koma(ms / 1000)} dtk`;

export const t = {
  appName: "Sound Sticker Maker",
  tabs: { create: "Buat", stickers: "Stikerku" },
  footer: "Video dan audiomu tetap di perangkat ini. Tanpa akun, tanpa iklan, tanpa watermark.",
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
    more: "Pengaturan lain",
    seconds: (n: number) => `${koma(n)} dtk`,
    times: (n: number) => `${koma(n)}×`,
  },

  /** The control that chooses a part of a video or of a sound. */
  clip: {
    startsAt: "Mulai dari",
    length: "Panjang",
    start: (name: string) => `Awal ${name.toLowerCase()}`,
    range: (from: string, to: string) => `${from} sampai ${to}`,
    earlier: (name: string) => `${name}: mulai 0,1 detik lebih awal`,
    later: (name: string) => `${name}: mulai 0,1 detik lebih akhir`,
  },

  video: {
    title: "Video",
    hint: "Gambar bergerak untuk stikermu",
    pick: "Pilih video",
    pickHint: `Paling besar ${INPUT.videoMaxBytes / MB} MB. Tidak diunggah ke mana pun.`,
    loading: "Membuka video…",
    change: "Ganti video",
    zoom: "Perbesar",
    drag: "Geser untuk mengatur posisi",
    clipName: "Potongan video",
    smoothness: "Kehalusan gerak",
    auto: "Otomatis",
    smoothnessNow: (fps: number, frames: number) => `${fps} fps · ${frames} gambar`,
    play: "Putar pratinjau",
    pause: "Jeda pratinjau",
    lengthHint: (max: number, one: number) => `Lebih dari ${one} detik otomatis dibagi jadi beberapa stiker. Paling panjang ${koma(max)} dtk.`,
    series: (parts: number, seconds: number) => `Jadi ${parts} stiker berurutan, masing-masing ${koma(seconds)} dtk, karena WhatsApp membatasi satu stiker 10 detik.`,
    cannotPlay: "Video itu tidak bisa diputar di perangkat ini.",
    cannotPlayWhy: (detail: string) => `Video itu tidak bisa diputar di perangkat ini.${detail ? ` (Rincian: ${detail})` : ""}`,
    notVideo: "File itu tidak dikenali sebagai video. Pilih file video, misalnya MP4.",
    incomplete: (kind: string) => `File ${kind} itu tidak lengkap, sepertinya unduhannya terputus. Simpan atau unduh ulang videonya, lalu pilih lagi.`,
    containerNo: (kind: string) => `Video itu berformat ${kind}, yang tidak bisa dibuka di browser. Ubah dulu ke MP4, lalu pilih lagi.`,
    codecNo: (kind: string) =>
      `Video itu ${kind}. Perangkat ini tidak bisa memutar jenis itu. Simpan ulang videonya sebagai MP4 biasa (H.264), atau buka halaman ini di Chrome.`,
    codecNever: (kind: string) => `Video itu ${kind}, jenis yang tidak bisa diputar di browser. Simpan ulang videonya sebagai MP4 biasa (H.264), lalu pilih lagi.`,
    deviceFailed: (kind: string, detail: string) =>
      `Video itu ${kind}, jenis yang seharusnya bisa dibuka, tetapi perangkat ini gagal memutarnya. Tutup aplikasi lain yang sedang memutar video, lalu coba lagi.${detail ? ` (Rincian: ${detail})` : ""}`,
    unreadable: "File itu tidak bisa dibaca dari penyimpanan perangkat. Kalau filenya ada di awan (Google Drive, Google Foto), unduh dulu ke ponsel, lalu pilih lagi.",
    noAnswer: (seconds: number) => `tidak ada jawaban dalam ${seconds} detik`,
    noPicture: "File itu tidak berisi gambar. Pilih file video.",
    noLength: "Panjang video itu tidak terbaca.",
    tooSlow: "Video itu tidak terbuka. Coba lagi, atau pilih video lain.",
    tooBig: (bytes: number, limit: number) => `Video itu ${mb(bytes)} MB. Batasnya ${limit / MB} MB: pilih video yang lebih pendek, atau potong dulu.`,
    cannotSeek: "Video tidak terbaca pada posisi itu.",
  },

  sound: {
    title: "Suara",
    hint: "Yang berbunyi saat stiker diketuk",
    pick: "Pilih suara",
    pickHint: "MP3, M4A, WAV, OGG, atau file video.",
    loading: "Membuka suara…",
    change: "Ganti suara",
    remove: "Hapus suara",
    clipName: "Potongan suara",
    delay: "Hening sebelum suara",
    volume: "Volume",
    play: "Putar suara",
    stop: "Berhenti",
    none: "Boleh dilewati. Suara asli video tidak pernah dipakai.",
    tooLong: (minutes: number) => `Audio itu lebih dari ${minutes} menit. Potong dulu, lalu pilih lagi.`,
    tooBig: (megabytes: number) => `File itu lebih dari ${megabytes} MB, terlalu besar untuk dibuka perangkat ini sekaligus.`,
    cannotRead: "Suara file itu tidak terbaca. Coba MP3, M4A, WAV, OGG, atau video yang ada suaranya.",
    empty: "File audio itu kosong.",
  },

  create: {
    title: "Buat",
    button: "Buat stiker",
    buttonMany: (n: number) => `Buat ${n} stiker`,
    reset: "Ulang dari awal",
    needVideo: "Pilih video dulu.",
    summary: (seconds: number) => `1 stiker ${koma(seconds)} dtk`,
    summaryMany: (parts: number, seconds: number) => `${parts} stiker × ${koma(seconds)} dtk`,
    withSound: (seconds: number) => `suara ${koma(seconds)} dtk`,
    silent: "tanpa suara",
    part: (index: number, total: number) => `Stiker ${index} dari ${total}`,
    frames: "Membaca video",
    fit: "Menyesuaikan ke 500 KB",
    sound: "Membuat file suara",
    check: "Memeriksa hasil",
    tooDetailed: "Gambar potongan ini terlalu rumit untuk masuk batas 500 KB dari WhatsApp. Pendekkan potongannya atau turunkan kehalusan gerak.",
    noWebp: "Perangkat ini tidak bisa membuat gambar WebP. Pakai Chrome, Edge, atau aplikasi Android-nya.",
    noIcon: "Ikon paket tidak bisa dibuat.",
    emptySound: "Suara yang dipilih kosong.",
    encoderShort: "File suara tidak selesai dibuat. Coba lagi.",
  },

  result: {
    title: "Stikermu",
    titleMany: (n: number) => `${n} stikermu`,
    passes: "Lolos aturan WhatsApp",
    refused: "WhatsApp akan menolak stiker ini:",
    sticker: "Stiker",
    sound: "Suara",
    noSound: "Tidak ada (stiker senyap)",
    stickerFacts: (f: { bytes: number; frames: number; durationMs: number }) => `512 × 512 · ${f.frames} gambar · ${dtk(f.durationMs)} · ${kb(f.bytes)} dari 500 KB`,
    soundFacts: (f: { bytes: number; durationMs: number }) => `${dtk(f.durationMs)} · ${kb(f.bytes)} dari 256 KB`,
    lowQuality: "Supaya muat di 500 KB, gambarnya harus dikompres berat. Potongan yang lebih pendek atau gerak yang kurang halus akan terlihat lebih tajam.",
    options: "Nama, emoji, dan paket",
    details: "Rincian file",
    toExport: "Lanjut ke ekspor WhatsApp",
    name: "Nama",
    nameMany: "Tiap stiker memakai nama ini ditambah nomor urutnya.",
    numbered: (name: string, index: number) => `${name} ${index}`,
    defaultName: "Stiker",
    emoji: "Emoji",
    emojiHint: "1 sampai 3. WhatsApp memakainya untuk mencari stiker.",
    pack: "Paket",
    newPack: "Paket baru…",
    newPackName: "Nama paket baru",
    packFull: (name: string, max: number) => `"${name}" sudah berisi ${max} stiker, batas paling banyak dari WhatsApp. Pilih paket lain.`,
    packNoRoom: (name: string, free: number, needed: number) => `"${name}" hanya muat ${free} stiker lagi, sedangkan ini ${needed} stiker. Pilih paket lain.`,
    save: "Simpan Stiker",
    saveMany: (n: number) => `Simpan ${n} stiker`,
    saving: "Menyimpan…",
    saved: (pack: string, count: number) => `Tersimpan di "${pack}" (${count} stiker).`,
    download: "Unduh file",
    downloaded: "Tersimpan di folder Download / Sound Sticker Maker.",
    openPack: "Buka paket",
    another: "Buat lagi",
    playSound: "Putar suara",
    stopSound: "Berhenti",
    /** Shown on the website only, under a finished sticker. */
    webToWhatsApp: "Untuk kirim ke WhatsApp, pakai aplikasi Android. Stiker bergerak dan bersuara hanya bisa masuk WhatsApp lewat aplikasi itu; dari website, yang terkirim cuma gambar diam.",
  },

  stickers: {
    newPack: "Paket baru",
    packName: "Nama paket",
    publisher: "Dibuat oleh",
    count: (n: number) => `${n} stiker`,
    empty: "Paket ini kosong. Buat stiker lalu simpan di sini.",
    createOne: "Buat stiker",
    silent: "Senyap",
    play: (name: string) => `Putar ${name}`,
    deletePack: "Hapus paket",
    rename: "Ubah nama paket",
    untitled: "Paket tanpa nama",
    defaultPack: "Stiker Suaraku",
    defaultPublisher: "Saya",
  },

  export: {
    title: "Ekspor ke WhatsApp",
    button: (app: string) => `Ekspor ke ${app}`,
    update: (app: string) => `Perbarui paket di ${app}`,
    preparing: "Menyiapkan paket",
    empty: "Paket ini masih kosong. Simpan stiker ke paket ini dulu.",
    padded: "WhatsApp hanya mau menerima paket berisi paling sedikit 3 stiker, jadi stikermu dikirim bersama salinannya sampai genap 3. Di WhatsApp, cukup kirim salah satunya.",
    tooMany: (extra: number, max: number) => `WhatsApp membolehkan paling banyak ${max} stiker dalam satu paket. Hapus ${extra}.`,
    webOnly:
      "Website tidak diizinkan menyerahkan stiker ke WhatsApp, jadi langkah ini hanya ada di aplikasi Android. Stiker yang dibuat di website ini tetap berada di browser ini; untuk memasukkan stiker ke WhatsApp, buatlah di aplikasinya.",
    getApp: "Ambil aplikasi Android",
    checking: "Mencari WhatsApp…",
    notInstalled: "WhatsApp tidak terpasang di ponsel ini.",
    tooOld: (app: string, version: string | null, min: string) =>
      `${app} ${version ?? ""} lebih lama dari ${min}, versi pertama yang bisa memutar suara stiker. Perbarui dulu, kalau tidak stikernya masuk tanpa suara.`,
    rollout: "Suara stiker butuh WhatsApp 2.26.48.10 atau lebih baru. WhatsApp masih menyalakan fitur ini akun demi akun, jadi di sebagian ponsel stiker bisa masuk tanpa suaranya.",
    inWhatsApp: (app: string) => `Paket ini sudah ada di ${app}.`,
    notYet: (app: string) => `Belum ada di ${app}.`,
    unknown: (app: string) => `${app} tidak memberi tahu apakah paket ini sudah ada di sana.`,
    changed: "Paket ini berubah setelah dikirim. Perbarui supaya WhatsApp mendapat versi barunya.",
    blocked: "Paket tidak dikirim, karena WhatsApp akan menolaknya:",
    added: (app: string) => `${app} memastikan: paket sudah ditambahkan. Buka sebuah chat, ketuk tombol stiker, lalu cari di sana.`,
    updated: "Versi baru sudah siap di ponsel ini. WhatsApp membacanya saat memuat stikermu berikutnya.",
    cancelled: (app: string) => `${app} ditutup tanpa menambahkan paket.`,
    rejected: (app: string) => `${app} menolak paket ini. Jawabannya:`,
    unavailable: (app: string) => `${app} tidak bisa dibuka.`,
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
    wrongSize: (w: number, h: number, side: number) => `Gambarnya ${w} × ${h}; harus ${side} × ${side}.`,
    stickerTooBig: (bytes: number, max: number) => `Stikernya ${kb(bytes)}; batasnya ${kb(max)}.`,
    still: "Stikernya tidak bergerak.",
    frameTooShort: (ms: number, min: number) => `Satu gambar tampil ${ms} ms; paling singkat ${min} ms.`,
    animationTooLong: (ms: number, max: number) => `Animasinya ${dtk(ms)}; batasnya ${max / 1000} dtk.`,
    soundTooBig: (bytes: number, max: number) => `Suaranya ${kb(bytes)}; batasnya ${kb(max)}.`,
    soundTooLong: (ms: number, max: number) => `Suaranya ${dtk(ms)}; batasnya ${max / 1000} dtk.`,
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

export type Strings = typeof t;
