# Sound Sticker Maker

Mengubah video menjadi **stiker WhatsApp bergerak dengan suara pilihan sendiri**. Semua diproses di perangkat pengguna. Gratis, tanpa akun, tanpa iklan, tanpa watermark.

| | |
|---|---|
| Website | https://sound-sticker-maker.vercel.app |
| Aplikasi Android | [Unduh APK terbaru](https://github.com/ezraanugrah/-Sound-Sticker-Maker-/releases/latest) (`.apk`, Android Package) |
| Aplikasi iPhone | Belum tersedia (`.ipa`). iPhone hanya memasang aplikasi dari App Store, yang butuh akun pengembang Apple dan Xcode. Untuk sekarang pengguna iPhone memakai website: stiker bisa dibuat dan diunduh, tetapi tidak langsung masuk ke WhatsApp |
| Versi | Website dan aplikasi Android 1.2.1 (18 Desember 2026) |

> **Yang perlu diketahui sebelum memakai**
>
> - Membuat stiker dan suaranya **sudah teruji**: file hasil diperiksa dengan alat terpisah dan lolos semua aturan WhatsApp.
> - **Untuk memasukkan stiker ke WhatsApp, pakai aplikasi Android.** Stiker yang dibuat di website hanya tersimpan di browser itu. WhatsApp hanya menerima paket stiker bersuara dari aplikasi yang terpasang di ponsel; membagikan file stikernya lewat menu Bagikan tidak menghasilkan stiker bersuara.
> - Aplikasi Android 1.1.2 **sudah dijalankan di emulator Android 14**: memilih video dan suara, klip 30 detik menjadi 3 stiker bersuara, menyimpan ke paket, dan panel ekspor ke WhatsApp tampil. Website 1.1.2 sudah membuat stiker bersuara di ponsel pemilik proyek.
> - **Mengekspor ke WhatsApp sudah berhasil di ponsel nyata.** Pada 17 Desember 2026, dengan aplikasi Android 1.1.5 di ponsel pemilik proyek, stiker masuk ke WhatsApp dan suaranya berbunyi ([docs/TESTING.md](docs/TESTING.md), bagian 4.3). Belum dilaporkan: mengirim stikernya ke orang lain, dan apakah penerima mendengar suaranya.
> - WhatsApp masih mengaktifkan fitur suara stiker secara bertahap. Di sebagian ponsel, stiker bisa masuk tanpa suaranya walaupun aplikasinya benar.

## Cara pakai

Aplikasinya berbahasa Indonesia.

Di ponsel, langkah 1 **Video**, 2 **Suara**, dan 3 **Buat** berjejer ke samping dan tampil satu per satu: ketuk nama langkahnya, tekan **Lanjut**, atau geser layar ke samping. Pratinjau video selalu tampil di atasnya. Di layar lebar (laptop), ketiga langkah tampil berdampingan (sejak 1.2.0).

1. **Video**: pilih video (paling besar 50 MB), geser gambar untuk mengatur posisi, pilih bagian dan panjang klip. Klip boleh sependek apa pun dan paling panjang 25 detik; dari video yang lebih panjang, pilih bagian 25 detiknya.
2. **Suara**: suara asli video ikut otomatis, persis sesuai potongan video (sejak 1.2.0). **Ganti suara** hanya untuk mengganti suara aslinya dengan file audio atau suara dari video lain (paling besar 50 MB). **Tanpa suara** membuat stiker senyap. Stiker tidak pernah dibuat senyap tanpa dipilih: kalau suara asli belum terambil, tombol **Buat stiker** menunggu, dan video yang memang tidak bersuara disebut terus terang (sejak 1.2.1).
3. **Buat**: tekan **Buat stiker**. Aplikasi mengecilkan hasilnya sampai muat di batas WhatsApp (512 × 512, 500 KB) dan memeriksanya.
4. Pilih **kategori** tepat di atas tombol **Simpan Stiker**, atau buat kategori baru. Di **Stikerku**, kategori berjejer ke samping.
5. Di aplikasi Android, buka **Stikerku** lalu tekan **Ekspor ke WhatsApp**. Tombolnya selalu bisa ditekan selama kategori berisi stiker, berapa pun isinya (1 sampai 30). WhatsApp sendiri hanya menerima paket berisi paling sedikit 3 stiker, jadi kategori berisi 1 atau 2 stiker dikirim bersama stiker kosong yang tidak terlihat untuk mengisi tempat yang tersisa; stikermu sendiri tidak digandakan (sejak 1.2.1). Kategori yang sudah ada di WhatsApp dikirim lagi sebagai paket baru, jadi isi terbarunya langsung masuk tanpa menunggu WhatsApp memperbarui sendiri; paket lamanya tidak lagi disediakan aplikasi.

**Klip lebih dari 10 detik.** WhatsApp menolak stiker dan suara yang lebih lama dari 10 detik, jadi satu stiker 25 detik dengan kecepatan biasa tidak mungkin dibuat. Untuk klip sampai 25 detik ada dua pilihan:

- **Stiker berurutan** (pilihan awal): klip dibagi menjadi 2 atau 3 stiker (masing-masing paling lama 10 detik) yang membawa potongan suaranya sendiri, untuk dikirim satu per satu. Suara bisa sepanjang klipnya, sampai 25 detik.
- **1 stiker dipercepat** (sejak 1.1.5): seluruh klip diputar lebih cepat supaya muat dalam satu stiker, misalnya 25 detik menjadi sekitar 2,5 kali lebih cepat. Suaranya tidak ikut dipercepat dan tetap paling lama 10 detik.

**Video yang tidak terbuka.** Aplikasi membaca jenis file dari isinya, bukan dari namanya, lalu menyebut sebabnya: jenis gambar yang tidak bisa diputar perangkat itu (misalnya HEVC di ponsel tertentu), format yang tidak dibuka browser (AVI, MKV), file yang terpotong, atau perangkat yang gagal memutarnya.

**Suara asli selalu diambil** (sejak 1.2.1). Suara video dibaca dari salinan file yang sudah dibuka, bukan dari file di galeri lagi. Bila cara cepat gagal (misalnya suara AMR, AC-3, E-AC-3, atau video dengan dua jalur suara), tiap jalur suara dicoba sendiri-sendiri, lalu video diputar tanpa terdengar dengan kecepatan dua kali dan suaranya direkam. Apa pun suara yang bisa diputar ponsel, bisa diambil.

**Video hanya diputar sekali.** Gambar stiker diambil dari video pratinjau yang sudah tampil di layar, bukan dari pemutar kedua di balik layar, dan aplikasi bekerja dari salinan file yang dipegangnya sendiri. Ponsel yang menolak memutar video yang sama dua kali sekaligus, atau yang tidak mengizinkan file dibaca ulang, tidak lagi menggagalkan pembuatan stiker.

Layar utama hanya memuat yang diperlukan. Zoom, awal klip per sepersepuluh detik, kehalusan gerak, panjang suara, jeda, volume, nama, emoji, dan rincian file ada di balik **Pengaturan lain**.

| | Website | Aplikasi Android |
|---|---|---|
| Membuat stiker dan suara | Ya | Ya |
| Menyimpan koleksi di perangkat | Ya | Ya |
| Mengunduh file `.webp` dan `.opus` | Ya | Ya (ke folder Download) |
| Ekspor ke WhatsApp | Tidak bisa; website tidak diizinkan menyerahkan stiker ke WhatsApp. Di bawah stiker yang sudah jadi ada petunjuk dan tombol **Unduh Aplikasi**: `.apk` (Android Package) dan `.ipa` (iOS App Store Package, ditandai belum tersedia) | Ya |

Website sudah diuji di Chromium (Chrome, Edge). Firefox dan Safari belum diuji; bila browser tidak bisa membuat stiker atau suara, aplikasi mengatakannya dengan jelas. Aplikasi Android butuh Android 8 atau lebih baru (Android 10 untuk tombol unduh), dan tidak meminta izin apa pun.

## Batas dari WhatsApp

| | Batas |
|---|---|
| Stiker | Animated WebP 512 × 512, paling besar 500 KB, paling lama 10 detik |
| Suara | Ogg Opus (`.opus`), paling besar 256 KB, paling lama 10 detik |
| Pack | 3 sampai 30 stiker (paket 1 atau 2 stiker digenapkan dengan stiker kosong yang tidak terlihat) |
| WhatsApp | Versi 2.26.48.10 atau lebih baru untuk suara |

Suara adalah file terpisah yang ditautkan ke stikernya di dalam pack. File Animated WebP sendiri tidak berisi audio.

Batas dari aplikasi ini sendiri: file video yang dipilih paling besar 50 MB. Video yang lebih besar ditolak dengan pesan yang menyebut ukurannya; potong dulu videonya, lalu pilih lagi.

## Untuk pengembang

Butuh Node.js 22 atau lebih baru. Untuk Android: JDK 21 dan Android SDK.

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run check
```

`npm run check` menjalankan pemeriksaan tipe dan uji unit. `npm run build` membuat website statis di `out/`.

File hasil unduhan bisa diperiksa terhadap aturan WhatsApp di luar aplikasi:

```bash
python3 tools/check_whatsapp_files.py stiker.webp suara.opus
```

Aplikasi Android memuat isi `out/` yang sama:

```bash
npm run android:sync
```

```bash
cd android && ./gradlew assembleDebug testDebugUnitTest
```

Susunan kode dan keputusan teknisnya ada di [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), bagian 9.

### Website

Vercel terhubung ke repository ini. Setiap push ke `main` langsung memperbarui https://sound-sticker-maker.vercel.app. Vercel menjalankan `npm run build` dan menyajikan folder `out/` (lihat `vercel.json`).

### Rilis Android

File APK tidak pernah disimpan di repository. APK rilis diunggah ke halaman [Releases](https://github.com/ezraanugrah/-Sound-Sticker-Maker-/releases). Kunci tanda tangan aplikasi disimpan di luar repository; lihat [docs/RELEASE.md](docs/RELEASE.md).

## Dokumen

| Dokumen | Isi |
|---|---|
| [docs/PRD.md](docs/PRD.md) | Kebutuhan produk dan kriteria diterima |
| [docs/TECHNICAL_FEASIBILITY.md](docs/TECHNICAL_FEASIBILITY.md) | Laporan kelayakan teknis beserta sumbernya |
| [docs/WHATSAPP_INTEGRATION.md](docs/WHATSAPP_INTEGRATION.md) | Mekanisme resmi WhatsApp: aturan stiker, suara, dan pack |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Pilihan platform, arsitektur, dan yang benar-benar dibangun |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Tahapan kerja, risiko, dan biaya |
| [docs/TESTING.md](docs/TESTING.md) | Hasil pengujian dan yang belum diuji |
| [docs/RELEASE.md](docs/RELEASE.md) | Cara membuat rilis dan catatan rilis |
| [spike/export-proof](spike/export-proof/README.md) | Aplikasi uji Phase 1b untuk membuktikan jalur ekspor |

## Tahapan

| Phase | Isi | Status |
|---|---|---|
| 1 | Riset dan perencanaan | Selesai |
| 1b | Bukti jalur ekspor di ponsel nyata | Terbukti dengan aplikasi yang dirilis: 17 Desember 2026, APK 1.1.5 di ponsel pemilik proyek, stiker masuk ke WhatsApp dan suaranya berbunyi |
| 2 | UI/UX | Selesai |
| 3 | Development | Selesai |
| 4 | Testing | Uji otomatis, uji browser, dan uji emulator Android selesai. Di ponsel nyata: ekspor ke WhatsApp berhasil dan suara berbunyi; **mengirim ke orang lain belum dilaporkan** |
| 5 | Release | Versi 1.0.0 dan 1.0.1 dirilis 16 Desember 2026. Website 1.1.0, 1.1.1, dan 1.1.2 menyusul di hari yang sama. APK 1.1.2 diterbitkan 17 Desember 2026, disusul website 1.1.3, lalu versi 1.1.4 dan 1.1.5 (website dan APK) di hari yang sama. Versi 1.2.0 (langkah ke samping, suara asli video, kategori, ekspor selalu bisa, logo baru) terbit 18 Desember 2026 |

## Prinsip proyek

- Tanpa API berbayar, registrasi, login, langganan, iklan, watermark, atau batas pemakaian buatan.
- Tanpa server, database, dan penyimpanan cloud. Video dan audio pengguna tidak meninggalkan perangkatnya.
- Tanpa pengunduh media sosial dan tanpa galeri publik.
- Tidak ada tombol ekspor palsu, dan tidak ada pengujian WhatsApp yang dinyatakan berhasil berdasarkan simulasi.
- Proyek ini berdiri sendiri dan tidak digabung dengan proyek lain.
