# Arsitektur — Sound Sticker Maker

| | |
|---|---|
| Tanggal | 16 Desember 2026 |
| Status | **Platform disetujui pemilik proyek pada 16 Desember 2026: pilihan C.** Rincian di bawah masih usulan sampai terbukti di Phase 1b dan Phase 3 |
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
  stickerIds: string[]   // 3 sampai 30 untuk bisa diekspor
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
