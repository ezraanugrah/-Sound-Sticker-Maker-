# Arsitektur — Sound Sticker Maker

| | |
|---|---|
| Tanggal | 16 Desember 2026 |
| Status | **Platform disetujui pemilik proyek pada 16 Desember 2026: pilihan C. Aplikasi sudah dibangun.** Bagian 1 sampai 8 adalah rencana awal; yang benar-benar dibangun dan bedanya dari rencana ada di bagian 9 |
| Dasar | [TECHNICAL_FEASIBILITY.md](TECHNICAL_FEASIBILITY.md) dan [WHATSAPP_INTEGRATION.md](WHATSAPP_INTEGRATION.md) |

## 1. Keterbatasan yang menentukan arsitektur

Brief meminta aplikasi berbasis website dengan pemrosesan di sisi pengguna bila memungkinkan, tanpa mengorbankan fungsi utama: ekspor stiker bergerak bersuara ke WhatsApp.

Hasil riset:

- **Pemrosesan** bisa sepenuhnya di sisi pengguna, di browser. Sudah dibuktikan.
- **Ekspor ke WhatsApp tidak bisa dari website atau PWA.** Mekanisme resmi butuh komponen yang hanya dimiliki aplikasi terpasang: di Android sebuah penyedia data (`ContentProvider`) yang dibaca WhatsApp, di iPhone jenis data khusus di papan klip sistem. Browser tidak memberi akses ke keduanya.

Jadi website saja tidak bisa memenuhi fungsi utama. Harus ada aplikasi yang terpasang di ponsel.

## 2. Pilihan platform

| | Pilihan | Ekspor resmi ke WhatsApp | Kelebihan | Kekurangan |
|---|---|---|---|---|
| A | **Website / PWA saja** | **Tidak bisa** | Paling mudah dibuat dan dibagikan; tanpa pemasangan | Fungsi utama hilang. Pengguna hanya bisa mengunduh file yang tidak bisa dimasukkan ke WhatsApp tanpa aplikasi lain |
| B | **Aplikasi Android asli** (Kotlin, Jetpack Compose) | Bisa | Paling cepat dan hemat memori; ukuran aplikasi kecil; cara resmi tanpa lapisan tambahan | Tidak ada versi website; tampilan dibuat khusus Android; mesin pemrosesan harus dibuat ulang dengan pustaka Android (libwebp lewat NDK) |
| C | **Inti web dibungkus menjadi aplikasi Android** (Capacitor, satu plugin Kotlin) | Bisa | Editor dan mesin pemrosesan ditulis sekali dan jalan di website maupun aplikasi; mesinnya sudah terbukti di Chromium; mudah diuji di browser; bagian Android kecil dan mengikuti contoh resmi | Kecepatan di ponsel kelas bawah belum terbukti; ukuran aplikasi sedikit lebih besar; ada dua target build |
| D | **Flutter atau React Native** | Bisa, dengan kode asli tambahan | Satu kode untuk Android dan iPhone | Pustaka stiker yang ada belum mendukung suara, jadi jembatan tetap ditulis sendiri; mesin pemrosesan web tidak bisa dipakai; tidak ada versi website |
| E | **Aplikasi iPhone** | Bisa menurut dokumen resmi | Menjangkau pengguna iPhone | Mac ini belum punya Xcode; US$ 99 per tahun; WhatsApp sendiri memperingatkan Apple ketat terhadap aplikasi stiker; ada masalah suara di iPhone yang baru diperbaiki |

## 3. Rekomendasi (disetujui 16 Des 2026)

**Pilihan C: inti web yang dibungkus menjadi aplikasi Android. Android dulu, iPhone ditunda.**

Alasannya:

1. **Fungsi utama terpenuhi.** Ekspor memakai mekanisme resmi lewat plugin Kotlin kecil.
2. **Paling dekat dengan permintaan brief.** Editor tetap aplikasi web dengan pemrosesan di sisi pengguna, memakai Next.js, TypeScript, Tailwind, dan Web Worker.
3. **Risiko teknis terbesar sudah diuji.** Membuat stiker bergerak dan suara Opus di mesin Chromium sudah berhasil dan cepat di percobaan Phase 1.
4. **Satu kode untuk dua tempat.** Website dan aplikasi Android memakai editor yang sama.
5. **Ada jalan mundur.** Bila ponsel kelas bawah terlalu lambat, hanya bagian konversi yang dipindah ke kode Android asli. Tampilan tidak berubah.

Yang perlu diterima dengan pilihan ini:

- **Aplikasi Android adalah produk utamanya.** Website menjadi pelengkap: editor, pratinjau, unduhan file, dan tempat mengambil aplikasi.
- Di website, tombol Export to WhatsApp **tidak ada**. Gantinya penjelasan jujur dan arahan memasang aplikasi Android.
- Pengguna iPhone belum bisa mengekspor sampai ada keputusan soal versi iPhone.

Bila pemilik proyek lebih mengutamakan kecepatan di ponsel kelas bawah daripada adanya versi website, pilihan B adalah alternatif yang sama sahnya.

## 4. Gambaran arsitektur yang diusulkan

```mermaid
flowchart TB
  subgraph UI["Antarmuka (React)"]
    U1["Unggah video dan audio"]
    U2["Editor: trim, crop, waveform, volume"]
    U3["Pratinjau"]
    U4["Koleksi dan pack"]
  end
  subgraph ENGINE["Mesin media (Web Worker, di perangkat)"]
    E1["Pembaca video: gambar 512 x 512, audio asli dibuang"]
    E2["Pengode WebP dan perangkai Animated WebP"]
    E3["Pembaca audio: trim, geser, volume, mono 48 kHz"]
    E4["Pengode Opus dan penulis Ogg"]
    E5["Pemeriksa aturan WhatsApp"]
  end
  STORE[("Penyimpanan lokal: stiker, suara, pack")]
  subgraph BRIDGE["Jembatan platform"]
    B1["Website: unduh file"]
    B2["Android: plugin Kotlin"]
  end
  WA["WhatsApp"]
  UI --> ENGINE
  ENGINE --> STORE
  STORE --> BRIDGE
  B2 -- "penyedia data dan intent resmi" --> WA
  WA -- "berhasil, dibatalkan, atau alasan ditolak" --> B2
```

Tidak ada kotak server di gambar ini karena memang tidak ada server.

## 5. Bagian-bagiannya

### 5.1 Antarmuka

React dengan Next.js (ekspor statis), TypeScript, Tailwind CSS. Halaman statis yang sama dipakai website dan dimuat di dalam aplikasi Android.

### 5.2 Mesin media

Berjalan di Web Worker agar layar tidak tersendat.

**Video menjadi stiker**

1. Buka file, ambil gambar demi gambar pada rentang trim. Audio asli tidak pernah dibaca.
2. Crop persegi sesuai pilihan pengguna, kecilkan ke 512 × 512.
3. Kode tiap gambar menjadi WebP dengan pengode bawaan browser.
4. Rangkai menjadi satu Animated WebP.
5. Bila hasil di atas batas: turunkan kualitas, lalu turunkan jumlah gambar per detik (15, 12, 10, 8). Bila tetap tidak muat, minta pengguna memendekkan klip.

Gambar diproses satu per satu dan langsung dikode. Gambar mentah tidak pernah ditumpuk di memori.

**Audio menjadi suara stiker**

1. Buka file, ambil bagian yang dipilih.
2. Tambahkan jeda awal bila suara diatur mulai belakangan, terapkan volume, samakan kenyaringan, cegah pecah.
3. Jadikan mono 48 kHz, kode menjadi Opus, tulis ke wadah Ogg tanpa celah cap waktu.

**Pemeriksa aturan**

Satu modul yang memeriksa semua aturan di [WHATSAPP_INTEGRATION.md](WHATSAPP_INTEGRATION.md) dengan logika yang sama dengan kode contoh resmi. Tidak ada file yang boleh diekspor sebelum lolos. Semua angka batas ada di satu berkas, karena WhatsApp sudah pernah mengubahnya.

### 5.3 Penyimpanan lokal

| Tempat | Website | Aplikasi Android |
|---|---|---|
| Stiker, suara, ikon pack | IndexedDB | Folder pribadi aplikasi |
| Keterangan pack | IndexedDB | Folder pribadi aplikasi |

Data hanya ada di perangkat. Tidak ada sinkronisasi.

Model data:

```ts
type Sticker = {
  id: string
  name: string
  createdAt: number
  image: Blob            // Animated WebP 512 x 512, paling besar 500 KB
  sound?: Blob           // .opus, paling besar 256 KB
  emojis: string[]       // 1 sampai 3
  durationMs: number
  soundDurationMs?: number
}

type Pack = {
  id: string             // pengenal untuk WhatsApp
  name: string
  publisher: string
  trayIcon: Blob         // PNG 96 x 96, paling besar 50 KB
  stickerIds: string[]   // 1 sampai 30 untuk bisa diekspor; 1 atau 2 dikirim bersama stiker kosong tembus pandang sampai 3 (lib/packfill.ts, lib/webp.ts blankSticker)
  dataVersion: number    // dinaikkan setiap isi pack berubah
}
```

### 5.4 Jembatan platform

Satu antarmuka dengan dua isi:

| Fungsi | Website | Aplikasi Android |
|---|---|---|
| Bisa mengekspor? | Tidak. Menampilkan penjelasan | Ya |
| Info WhatsApp | — | Terpasang atau tidak, versi, biasa atau Business |
| Tambah pack | — | Menulis file ke folder aplikasi, memanggil intent resmi, mengembalikan jawaban WhatsApp |
| Pack sudah ditambahkan? | — | Bertanya ke WhatsApp lewat jalur resminya |
| Unduh file | Ya | Ya |

Plugin Android berisi tiga hal, mengikuti kode contoh resmi:

1. **Penyedia data stiker** (`ContentProvider`) yang menyajikan keterangan pack, daftar stiker termasuk kolom `sticker_sound_file_name`, dan isi file dari folder aplikasi.
2. **Pemanggil intent** `com.whatsapp.intent.action.ENABLE_STICKER_PACK` yang menunggu hasil.
3. **Pemeriksa** versi WhatsApp dan status pack.

### 5.5 Susunan folder yang diusulkan

```
/
├─ README.md
├─ docs/                  dokumen proyek
├─ app/                   halaman (Next.js, ekspor statis)
├─ components/            komponen antarmuka
├─ lib/
│  ├─ limits.ts           semua batas WhatsApp di satu tempat
│  ├─ video/              pembaca video, trim, crop
│  ├─ webp/               pengode dan perangkai Animated WebP
│  ├─ audio/              pembaca audio, olah suara, pengode Opus, penulis Ogg
│  ├─ validate/           pemeriksa aturan
│  ├─ store/              koleksi dan pack
│  └─ bridge/             jembatan platform: web dan android
├─ workers/               Web Worker mesin media
├─ android/               proyek Capacitor dan plugin Kotlin
├─ tests/
└─ public/
```

## 6. Privasi dan keamanan

- Video dan audio tidak pernah dikirim ke mana pun. Tidak ada server untuk menerimanya.
- Tidak ada akun, analitik, iklan, atau pelacak.
- Huruf dan semua berkas aplikasi dibawa sendiri, tidak diambil dari layanan luar saat dipakai.
- Sasaran untuk aplikasi Android: **tanpa izin internet sama sekali**, sehingga privasinya bisa diperiksa siapa pun. Ini dibuktikan di Phase 3.
- Penyedia data stiker hanya bisa dibaca WhatsApp (izin `com.whatsapp.sticker.READ`), hanya menyajikan file yang terdaftar di pack, dan menolak nama file yang mencoba keluar dari folder pack.
- Aplikasi tidak meminta akses ke seluruh galeri. Pengguna memilih file lewat pemilih file sistem.

## 7. Yang sengaja tidak ada

Server, database, penyimpanan cloud, API berbayar, akun, login, langganan, iklan, watermark, batas pemakaian, pengunduh media sosial, galeri publik.

## 8. Yang harus dibuktikan sebelum arsitektur ini dianggap final

| Hal | Kapan |
|---|---|
| WhatsApp menerima pack dari aplikasi kita dan memutar suaranya | Phase 1b |
| Membaca video nyata di WebView Android berjalan lancar | Phase 3, tahap M2 |
| Kecepatan dan memori di ponsel kelas menengah memenuhi sasaran | Phase 3 dan 4 |
| Aplikasi Android bisa berjalan tanpa izin internet | Phase 3, tahap M1 |
| Pemasangan APK di ponsel pemilik proyek tidak terhalang aturan verifikasi pengembang | Phase 1b |

## 9. Yang dibangun (16 Des 2026) dan bedanya dari rencana

Bagian 5 ditulis sebelum ada kode. Inilah yang benar-benar dibangun. Bila bagian 5 dan bagian ini berbeda, bagian ini yang berlaku.

### 9.1 Susunan folder yang sebenarnya

```
/
├─ app/                    halaman (Next.js, ekspor statis ke out/)
├─ public/worklets/        perekam suara yang berjalan di jalur audio (dipakai videosound.ts)
├─ components/             App, Editor, ClipPicker, VideoStage, Waveform, ResultPanel, Collection, ui
├─ lib/
│  ├─ limits.ts            semua batas WhatsApp dan rencana frame
│  ├─ strings.ts           semua kalimat di layar, siap diterjemahkan
│  ├─ video.ts             buka video, ambil gambar pada rentang yang dipilih
│  ├─ videofile.ts         baca jenis file video dan jalur suaranya dari isinya
│  ├─ videosound.ts        ambil suara asli video: urai sekaligus, per jalur suara, atau rekam saat diputar
│  ├─ sticker.ts           pas-kan ke 500 KB, ikon pack
│  ├─ webp.ts              perangkai dan pembaca Animated WebP, stiker kosong tembus pandang
│  ├─ packfill.ts          isi paket untuk WhatsApp (minimal 3) dan pengenal paket
│  ├─ audio.ts             buka audio, olah suara, kode Opus, putar
│  ├─ ogg.ts               penulis dan pembaca Ogg Opus
│  ├─ validate.ts          pemeriksa aturan WhatsApp
│  ├─ store.ts             koleksi dan pack (IndexedDB)
│  └─ bridge.ts            jembatan platform: web dan Android
├─ android/                proyek Capacitor dan plugin Kotlin StickerExport
├─ tests/                  uji unit (Vitest) memakai file nyata
├─ tools/preview_server.py server uji lokal
└─ spike/export-proof/     aplikasi uji Phase 1b
```

### 9.2 Bedanya dari rencana

| Rencana di bagian 5 | Yang dibangun | Alasan |
|---|---|---|
| Mesin media di Web Worker | Berjalan di halaman utama | Gambar video hanya bisa diambil dari elemen `<video>`, yang tidak ada di Worker. Pengodean memakai fungsi browser yang tidak menahan layar, jadi progres tetap bergerak dan tombol Cancel tetap bisa ditekan |
| Pembaca video dari pustaka khusus | Elemen `<video>` bawaan browser | Tanpa pustaka tambahan, dan otomatis menangani video miring serta semua format yang bisa diputar perangkat |
| Gambar diambil dengan melompat ke tiap titik waktu | Video diputar satu kali tanpa suara dan gambar diambil saat titik waktunya lewat; titik yang terlewat diambil ulang dengan melompat tepat ke sana | Melompat butuh sekitar 1 detik per gambar pada video 4K (47 detik untuk satu stiker). Dengan diputar: 9 detik. Diukur 16 Des 2026 |
| Gambar mentah tidak pernah ditumpuk di memori | Semua gambar klip (512 × 512) disimpan sementara sampai stiker jadi | Pencarian kualitas perlu mengode gambar yang sama beberapa kali. Paling banyak 148 gambar, kira-kira 155 MB, dilepas begitu selesai |
| Bila tidak muat: turunkan kualitas, lalu turunkan gambar per detik secara otomatis | Pilihan "Auto" menentukan gambar per detik dari panjang klip sejak awal (15, 12, 10, 8), lalu kualitas dicari sampai muat. Bila tetap tidak muat, pengguna diberi tahu | Lebih bisa ditebak: angka yang tampil di layar sebelum membuat adalah angka yang dipakai |
| Stiker di aplikasi Android disimpan di folder pribadi aplikasi | Koleksi tetap di IndexedDB di kedua platform. Salinan untuk WhatsApp ditulis ke folder pribadi aplikasi saat pack diekspor | Satu kode penyimpanan untuk web dan Android. Penyedia data stiker tetap membaca dari folder aplikasi, jadi WhatsApp bisa membacanya walau editor tidak sedang dibuka |
| `Pack.trayIcon` dan `Pack.stickerIds` | Ikon pack dibuat dari stiker pertama saat ekspor; tiap stiker menyimpan `packId` | Lebih sedikit data yang harus dijaga tetap cocok |

### 9.3 Cara stiker dipas-kan ke 500 KB

1. Sekitar sepuluh gambar dari klip dikode pada beberapa tingkat kualitas untuk memperkirakan kualitas tertinggi yang masih muat (pencarian biner).
2. Semua gambar dikode pada kualitas itu dan dirangkai.
3. Bila hasil nyatanya masih di atas sasaran (495.000 byte, sedikit di bawah batas 512.000), kualitas diturunkan dan langkah 2 diulang.
4. Bila kualitas terendah pun jelas tidak muat, proses berhenti lebih awal dengan pesan agar klip dipendekkan.

File jadi selalu dibaca ulang dan diukur dengan pemeriksa aturan sebelum ditampilkan sebagai "Passes WhatsApp's rules".

Batas milik aplikasi sendiri juga disimpan di `lib/limits.ts`, terpisah dari batas WhatsApp: file video paling besar 50 MB (`INPUT.videoMaxBytes`, 1 MB = 1024 × 1024 byte). Ukuran diperiksa sebelum file dibaca, sehingga file yang terlalu besar tidak memakan waktu maupun memori.

### 9.4 Tidak ada lalu lintas keluar

Halaman produksi membawa aturan keamanan isi (`Content-Security-Policy`) yang hanya mengizinkan halaman berbicara dengan dirinya sendiri (`connect-src 'self' blob: data:`). Huruf dibawa sendiri. Saat diuji di browser, semua permintaan jaringan hanya menuju alamat halaman itu sendiri.

Aplikasi Android melangkah lebih jauh: ia **tidak meminta izin internet sama sekali**, sehingga sistem Android sendiri yang menolak setiap sambungan. Halaman editor dimuat dari dalam APK. Permintaan huruf emoji ke layanan Google, yang biasanya dilakukan pustaka Android saat aplikasi dibuka, dimatikan di `AndroidManifest.xml`.

### 9.5 Sisi Android

| File di `android/app/src/main/java/com/soundstickermaker/app/` | Tugas |
|---|---|
| `StickerExportPlugin.kt` | Jembatan antara editor dan Android. Nama perintah dan bentuk jawabannya adalah kontrak di `lib/bridge.ts` |
| `PackRepository.kt` | Menyimpan pack di penyimpanan pribadi aplikasi. File baru masuk ke folder tunggu dan baru menjadi pack setelah lolos pemeriksaan; pack diganti utuh, sehingga WhatsApp tidak pernah melihat pack setengah jadi |
| `PackChecks.kt`, `FileChecks.kt` | Memeriksa ulang setiap file terhadap batas WhatsApp di sisi Android, tanpa mempercayai editor |
| `StickerContentProvider.kt` | Pintu yang dibaca WhatsApp: daftar pack, daftar stiker beserta nama file suaranya, dan isi file. Hanya bisa dibaca pemegang izin `com.whatsapp.sticker.READ`, dan hanya menyerahkan file yang terdaftar di pack |
| `WhatsApp.kt` | Memeriksa WhatsApp terpasang dan versinya, mengirim permintaan tambah pack, dan menanyakan apakah pack sudah ditambahkan |
| `AccessLog.kt` | Mencatat setiap pembacaan oleh aplikasi lain, supaya terlihat apa yang benar-benar dibaca WhatsApp |
| `Downloads.kt` | Menyimpan file ke `Download/Sound Sticker Maker` tanpa izin penyimpanan (Android 10 ke atas) |
| `MainActivity.java` | Mendaftarkan plugin, tema gelap, dan menghilangkan gambar "play" bawaan Android pada video |

Build rilis ditandatangani dengan kunci di luar repository ([RELEASE.md](RELEASE.md)) dan tidak diperkecil dengan R8, karena plugin dipanggil lewat namanya dari halaman web.

