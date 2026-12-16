# Laporan Kelayakan Teknis — Sound Sticker Maker

| | |
|---|---|
| Tanggal | 16 Desember 2026 |
| Lingkup | Phase 1: apakah stiker bergerak dengan suara pilihan sendiri bisa dibuat di perangkat pengguna dan diekspor ke WhatsApp lewat mekanisme resmi |
| Cara kerja | Membaca dokumen dan kode resmi, membaca laporan pengembang lain, riset web, dan tiga percobaan langsung di Mac ini |

Tanda yang dipakai: **[diperiksa sendiri]** berarti saya membaca sumber utamanya atau menjalankan percobaannya. **[riset]** berarti ditemukan lewat riset web dan sumbernya dicantumkan, tetapi tidak saya uji sendiri.

## 1. Kesimpulan

**Layak, dengan satu syarat: bagian ekspor harus berupa aplikasi yang terpasang di ponsel, bukan website.**

| Pertanyaan | Jawaban | Dasar |
|---|---|---|
| Apakah WhatsApp punya mekanisme resmi untuk stiker bergerak dengan suara dari aplikasi pihak ketiga? | **Ya**, sejak 10 Desember 2026 | Dokumen dan kode resmi [diperiksa sendiri] |
| Apakah file Animated WebP bisa berisi audio? | **Tidak.** Suara adalah file terpisah yang ditautkan di dalam pack | Dokumen resmi [diperiksa sendiri] |
| Apakah website atau PWA bisa mengekspor lewat mekanisme resmi? | **Tidak**, baik di Android maupun iPhone | Cara kerja mekanismenya [diperiksa sendiri], batasan browser [riset] |
| Apakah aplikasi Android bisa? | **Ya menurut dokumen dan kode resmi.** Belum saya buktikan di ponsel nyata | Kode contoh resmi [diperiksa sendiri] |
| Apakah video dan audio bisa diproses seluruhnya di perangkat, tanpa server? | **Ya** | Percobaan di Chromium [diperiksa sendiri] |
| Apakah video nyata muat di batas 500 KB? | **Ya.** Sampai 5 detik dengan kualitas baik; 10 detik dengan kualitas rendah | Percobaan ukur [diperiksa sendiri] |
| Apakah butuh biaya berjalan? | **Tidak.** Rp 0 per bulan | Tidak ada server, database, atau API |

Hal terpenting yang **belum** terbukti: WhatsApp di ponsel nyata menerima pack buatan kita dan memutar suaranya. Fitur ini baru berumur 6 hari dan masih diluncurkan bertahap. Karena itu roadmap mengusulkan uji kecil di ponsel nyata (Phase 1b) sebelum membangun editor.

## 2. Status repository

Diperiksa 16 Desember 2026 [diperiksa sendiri]:

| Hal | Keadaan |
|---|---|
| Alamat | https://github.com/ezraanugrah/-Sound-Sticker-Maker- |
| Visibilitas | Publik |
| Dibuat | 16 Desember 2026 |
| Deskripsi | "Viral stiker musik" |
| Isi saat diperiksa | **Kosong**: tanpa file, tanpa branch, tanpa lisensi |
| Folder lokal | Kosong dan belum terhubung ke Git |
| Hubungan dengan proyek lain | Tidak ada. Proyek ini berdiri sendiri |

Yang dilakukan di Phase 1: folder lokal dihubungkan ke repository ini, branch `main` dibuat, dan dokumen perencanaan di-push. Belum ada kode aplikasi.

## 3. Dukungan resmi WhatsApp

Rincian lengkap ada di [WHATSAPP_INTEGRATION.md](WHATSAPP_INTEGRATION.md). Intinya [diperiksa sendiri]:

- Repository resmi `WhatsApp/stickers` menambahkan "optional sticker sounds" ke aplikasi contoh Android dan iOS pada 10 Desember 2026, lalu memperbarui dokumennya pada 13 dan 14 Desember 2026.
- Butuh WhatsApp Android 2.26.48.10 atau iOS 2.26.48.23 ke atas.
- Stiker: Animated WebP 512 × 512, paling besar 500 KB, paling lama 10 detik. Suara: `.opus` atau `.m4a`, paling besar 256 KB, paling lama 10 detik. Pack: 3 sampai 30 stiker.
- Suara diputar saat stiker diketuk.

Dua temuan yang mengubah rencana:

1. **Peluncuran bertahap di sisi server.** Pada 10 Desember seorang pengembang melaporkan WhatsApp 2.26.48.74 menerima pack tetapi tidak pernah membaca kolom suara. Pada 11 Desember tim WhatsApp menjawab bahwa fitur "masih diluncurkan di sisi server" ([issue #1163](https://github.com/WhatsApp/stickers/issues/1163)). Jadi versi yang cukup baru belum menjamin suara terbaca.
2. **WhatsApp Business menolak pack bersuara.** Laporan [#1185](https://github.com/WhatsApp/stickers/issues/1185) masih terbuka per 15 Desember.

## 4. Kenapa website tidak bisa mengekspor

### Android

Mekanisme resmi butuh dua hal yang hanya dimiliki aplikasi terpasang [diperiksa sendiri]: sebuah `ContentProvider` yang dibaca WhatsApp, dan intent `ENABLE_STICKER_PACK` yang mengembalikan hasil.

| Jalur web | Bisa? | Alasan [riset] |
|---|---|---|
| Website biasa atau PWA terpasang | Tidak | Aplikasi PWA di Android dibuat Chrome dari manifest web; tidak ada tempat untuk komponen Android seperti `ContentProvider` |
| Trusted Web Activity | Tidak dengan sendirinya | Halamannya berjalan di browser. Penyedia data harus ditulis sebagai kode Android terpisah, dan saat itu ia sudah menjadi aplikasi asli |
| Tautan `intent://` dari Chrome | Tidak | Chrome hanya membuka aktivitas yang ditandai boleh dibuka browser dan tidak menerima hasil balik |
| Tautan `wa.me` | Tidak | Hanya nomor telepon dan teks |
| Pembuat stiker di WhatsApp Web | Tidak | Hanya stiker tunggal tanpa suara; tidak ada impor pack |
| Membagikan file `.webp` lewat menu Bagikan | Tidak untuk tujuan ini | Tidak ada dokumentasi resmi. Laporan pihak lain menyebut file tiba sebagai gambar. Suara tidak bisa disertakan |

### iPhone

Mekanisme resmi menaruh data dengan jenis khusus `net.whatsapp.third-party.sticker-pack` di papan klip sistem [diperiksa sendiri]. Menurut kode sumber WebKit [riset], halaman web hanya bisa menulis teks, HTML, alamat, PNG, dan SVG sebagai jenis asli. Jenis lain dibungkus dalam satu wadah milik WebKit yang tidak dibaca WhatsApp. Jadi Safari dan PWA di iPhone juga tidak bisa.

### Jalan pintas yang bukan jalur resmi

- **File `.wastickers`**: format ZIP buatan aplikasi pembuat stiker pihak ketiga. Tidak didokumentasikan WhatsApp, dan tetap butuh aplikasi lain untuk memasukkannya [riset]. Tidak ditemukan bukti format ini membawa suara.
- **Layanan yang meminta menautkan akun WhatsApp atau memindai kode QR**: bukan mekanisme resmi dan berisiko bagi akun pengguna. Tidak dipakai.

### Pustaka jembatan yang sudah ada

Pustaka sumber terbuka untuk React Native, Flutter, Cordova, dan Capacitor sebagian besar sudah lama tidak diperbarui, dan **tidak ada yang mendukung kolom suara** yang baru [riset]. Jembatan ke WhatsApp ditulis sendiri mengikuti kode contoh resmi. Ukurannya kecil: satu penyedia data dan satu pemanggilan intent.

## 5. Pemrosesan di perangkat

### Tiga pilihan mesin

| Pilihan | Kelebihan | Kekurangan | Putusan |
|---|---|---|---|
| **ffmpeg.wasm** | Satu alat untuk semua format; sudah berisi pengode WebP bergerak dan Opus | Rilis terakhir awal 2025 (`@ffmpeg/core` 0.12.10); berkas inti 32 MB; inti berlisensi GPL; menurut tolok ukur proyeknya sendiri sekitar 25 kali lebih lambat dari ffmpeg asli; versi banyak-utas butuh `SharedArrayBuffer`, yang tidak tersedia di WebView Android [riset] | Tidak dipakai sebagai mesin utama |
| **Kemampuan bawaan browser** ditambah kode kecil sendiri | Cepat karena memakai pengode bawaan; tidak ada unduhan besar; terbukti di percobaan | Bergantung pada mesin Chromium untuk pengode WebP dan Opus; browser lain butuh cadangan | **Direkomendasikan** |
| **Kode Android asli** (MediaCodec, libwebp lewat NDK) | Paling cepat dan hemat memori | Tidak bisa dipakai di website; lebih lama dibuat dan diuji | Cadangan bila ponsel kelas bawah terlalu lambat |

### Bukti untuk pilihan yang direkomendasikan [diperiksa sendiri]

Dijalankan di Chromium 156, mesin yang sama dengan WebView Android. Angka lengkapnya di [TESTING.md bagian 2](TESTING.md#2-percobaan-kelayakan-phase-1-16-des-2026).

| Pekerjaan | Cara | Hasil |
|---|---|---|
| Gambar menjadi stiker bergerak | Tiap gambar dikode pengode WebP bawaan (`convertToBlob`), lalu dirangkai menjadi Animated WebP oleh perangkai buatan sendiri (sekitar 20 baris) | Sekitar 23 ms per gambar 512 × 512. File sah menurut `webpinfo` dan `webpmux` |
| Audio menjadi `.opus` | Pengode Opus bawaan (`AudioEncoder`), lalu ditulis ke wadah Ogg oleh penulis buatan sendiri | 9,9 detik dikode dalam 61 ms. Lolos logika pemeriksa resmi WhatsApp, tanpa celah cap waktu |
| Format yang diakui bisa dibaca mesin ini | Ditanyakan ke browser | Audio: MP3, M4A/AAC, AAC, Ogg Opus, FLAC. Video: H.264, HEVC, VP8, VP9, AV1 dalam MP4 atau WebM. Jenis `video/quicktime` (MOV) dijawab "tidak" |

Catatan untuk MOV: wadah MOV serumpun dengan MP4 dan biasanya terbaca bila isinya H.264, tetapi ini harus diuji dengan file nyata di Phase 3.

### Dukungan di browser lain [riset]

Sumber: data kompatibilitas MDN per 15 Desember 2026.

| Kemampuan | Chromium (Chrome, Edge, WebView Android) | Safari | Firefox |
|---|---|---|---|
| Membaca video lewat WebCodecs | Sejak versi 94 | Sejak 16.4 | Desktop sejak 130; Android tidak |
| Pengode Opus bawaan | Sejak versi 94 | Sejak 26.0 | Desktop sejak 130; Android tidak |
| Pengode WebP bawaan di canvas | Ya | **Tidak** | Ya |

Akibatnya: aplikasi Android dan Chrome di komputer memakai jalur cepat yang sudah terbukti. Safari butuh pengode WebP cadangan berbasis WebAssembly, misalnya `wasm-webp` (0.1.0, Maret 2026, lisensi MIT, 482 KB). Karena ekspor ke WhatsApp memang hanya ada di aplikasi Android, dukungan Safari untuk editor berprioritas lebih rendah dan diputuskan di Phase 3.

### Cara alat lain mengatasi batas 500 KB [riset]

Pustaka `wa-sticker-formatter` memakai 15 gambar per detik, mulai dari kualitas 80, menurunkannya bertahap sampai 10, dan pindah ke 10 gambar per detik saat kualitas sudah 30 atau kurang. `whatsapp-web.js` memakai 10 gambar per detik dan 5 detik. Ini sejalan dengan hasil ukur di bawah.

### Cadangan di kode Android asli [riset]

Bila mesin web terlalu lambat di ponsel kelas bawah: Android 10 ke atas punya pengode Opus dan penulis Ogg bawaan, dan Media3 1.12 menambah penulis Ogg. Android **tidak** punya pengode WebP bergerak bawaan, jadi perlu libwebp lewat NDK atau pustaka siap pakai. FFmpegKit sudah dihentikan pengembangnya dan tidak dipakai.

### Pustaka pendukung yang diusulkan

| Kebutuhan | Usulan | Keadaan per 16 Des 2026 [diperiksa sendiri lewat npm] |
|---|---|---|
| Membaca video dan audio (membuka wadah, mengambil gambar dan sampel) | Mediabunny | Versi 1.66.8, terbit 15 Des 2026, lisensi MPL-2.0, tanpa dependensi. Dokumennya menyebut baca dan tulis MP4, MOV, WebM, MKV, WAVE, MP3, Ogg, ADTS, FLAC, serta trim, crop, resize, dan resample lewat WebCodecs. Tidak menulis WebP |
| Menyamakan kenyaringan | `ebur128-wasm` atau `@audio/loudness`, atau hitungan sederhana sendiri | Pustaka kecil berlisensi bebas tersedia [riset]; dipilih di Phase 3 |
| Pengode cadangan untuk browser tanpa pengode bawaan | `wasm-webp` (stiker), `libopus-wasm` atau `@audio/encode-opus` (suara) | Tersedia dan berlisensi bebas [riset]; hanya dipakai bila perlu |
| Waveform | wavesurfer.js atau gambar sendiri di canvas | Versi 8.1.2, terbit 9 Des 2026, lisensi BSD-3-Clause |
| Kerangka web | Next.js, TypeScript, Tailwind CSS | Next.js 16.5.2 |
| Pembungkus Android | Capacitor | Versi 9.2.0, terbit 11 Des 2026 |

Kemampuan Mediabunny di atas berasal dari dokumennya, belum saya uji. Bila ternyata tidak cocok, pembaca video bawaan browser (elemen `<video>` dan canvas) menjadi cadangan.

### Batas 500 KB

Hasil ukur [diperiksa sendiri]:

| Panjang stiker | Rekaman nyata dengan gerakan ringan |
|---|---|
| 3 detik | Muat pada 15 gambar per detik dengan kualitas baik |
| 5 detik | Muat pada 12 gambar per detik dengan kualitas baik |
| 8 detik | Muat pada 10 gambar per detik dengan kualitas sedang |
| 10 detik | Muat pada 10 sampai 12 gambar per detik dengan kualitas rendah |

Video yang sangat ramai detailnya bisa tidak muat pada 10 detik. Karena itu aplikasi memilih jumlah gambar per detik dan kualitas secara otomatis, dan menganjurkan stiker 2 sampai 5 detik.

### Jebakan yang ditemukan [diperiksa sendiri]

- Resep `.m4a` resmi menghasilkan file 96 kHz, dan dari audio tepat 10 detik menghasilkan durasi 10,01 detik, yang melewati batas. `.opus` tidak punya masalah ini.
- Durasi gambar di WebP berupa milidetik bulat. Jumlahnya harus dihitung agar tidak melewati 10.000 ms.
- Batas resmi sudah berubah sekali (ukuran suara diturunkan ke 256 KB pada 14 Des 2026). Semua batas disimpan di satu tempat.

## 6. Platform dan pembagian aplikasi

| Hal | Fakta | Sumber |
|---|---|---|
| Capacitor di Android | Versi 9: `minSdk` 26 (Android 8), target SDK 37. Kode Kotlin sendiri dan `ContentProvider` didukung lewat cara biasa | Dokumen Capacitor [riset], versi [diperiksa sendiri] |
| Peralatan di Mac ini | Android SDK (platform 34, 36, 37), NDK 28, Java 21, `adb` tersedia. **Xcode tidak terpasang**, jadi aplikasi iPhone belum bisa dibangun di sini | [diperiksa sendiri] |
| Syarat Google Play | Aplikasi baru wajib menargetkan API 36 | [riset] |
| Biaya Google Play | US$ 25 sekali. Akun pribadi baru wajib uji tertutup 12 penguji selama 14 hari | [riset] |
| Verifikasi pengembang Android | Berlaku di Indonesia sejak 30 Sep 2026 untuk aplikasi dari toko yang ikut serta. Menurut FAQ Google, APK yang dipasang langsung belum terkena; perluasan ke semua perangkat direncanakan 2027. Ada jenis akun gratis untuk distribusi terbatas | [riset], dicek silang dengan satu pencarian |
| Biaya Apple | US$ 99 per tahun. Tanpa bayar, aplikasi hanya bisa dipasang di iPhone sendiri lewat Xcode dan kedaluwarsa 7 hari | [riset] |

Ada dua pernyataan Google yang tidak sepenuhnya sejalan tentang pemasangan APK langsung di Indonesia. Ini dicoba langsung di ponsel pemilik proyek pada Phase 1b.

## 7. Rekomendasi teknologi

| Lapisan | Pilihan |
|---|---|
| Editor dan antarmuka | Next.js (ekspor statis), React, TypeScript, Tailwind CSS |
| Pemrosesan | Web Worker; pengode WebP dan Opus bawaan browser; perangkai Animated WebP dan penulis Ogg buatan sendiri; Mediabunny untuk membaca file |
| Penyimpanan lokal | IndexedDB di website; penyimpanan aplikasi di Android |
| Aplikasi Android | Capacitor 9 dengan satu plugin Kotlin: penyedia data stiker, pemanggil intent WhatsApp, pemeriksa versi |
| Pengujian | Vitest, Testing Library, Playwright, alat libwebp, ponsel nyata |
| Kode dan hosting | GitHub; Vercel untuk versi website (setelah disetujui) |
| Tidak dipakai | Server, database, penyimpanan cloud, API berbayar, akun, analitik, ffmpeg.wasm |

Alasan dan pilihan lain ada di [ARCHITECTURE.md](ARCHITECTURE.md).

## 8. Yang belum terbukti

1. WhatsApp di ponsel nyata menerima pack buatan kita dan memutar suaranya.
2. Akun pemilik proyek sudah mendapat fitur ini di sisi server WhatsApp.
3. Kecepatan dan memori pemrosesan di ponsel Android kelas menengah dan bawah.
4. Membaca video nyata di dalam WebView (percobaan memakai gambar buatan).
5. Kualitas stiker dari video dengan gerakan cepat.
6. Perilaku browser selain Chromium.
7. Pemasangan APK langsung di ponsel pemilik proyek di bawah aturan verifikasi pengembang.

## 9. Sumber

**Resmi WhatsApp [diperiksa sendiri, 16 Des 2026]**

- https://github.com/WhatsApp/stickers (README, Android/README.md, iOS/README.md, kode contoh; perubahan terakhir 14 Des 2026)
- https://github.com/WhatsApp/stickers/wiki/Sticker-Sounds (Des 2026)
- https://github.com/WhatsApp/stickers/issues/1163, https://github.com/WhatsApp/stickers/issues/1181, https://github.com/WhatsApp/stickers/issues/1185

**Laporan pers tentang fitur bawaan WhatsApp [riset]**

- https://wabetainfo.com/whatsapp-is-rolling-out-new-sound-sticker-messages-on-android/ (25 Nov 2026)
- https://tekno.kompas.com/read/2026/11/27/09030017/stiker-whatsapp-kini-bisa-bersuara-begini-cara-membuatnya (27 Nov 2026)
- https://www.igeeksblog.com/whatsapp-sound-stickers-iphone-android/ (8 Des 2026)

**Batasan browser [riset]**

- https://developer.chrome.com/docs/android/intents
- https://developer.chrome.com/docs/android/trusted-web-activity/overview
- https://web.dev/articles/webapks
- https://github.com/WebKit/WebKit/blob/main/Source/WebCore/platform/ios/PlatformPasteboardIOS.mm
- https://webkit.org/blog/10855/async-clipboard-api/ (23 Jun 2020)

**Platform dan pembagian aplikasi [riset]**

- https://capacitorjs.com/docs/android/custom-code, https://capacitorjs.com/docs/plugins/android
- https://developer.android.com/jetpack/androidx/releases/webkit
- https://support.google.com/googleplay/android-developer/answer/11926878
- https://support.google.com/googleplay/android-developer/answer/6112435
- https://support.google.com/googleplay/android-developer/answer/14151465
- https://developer.android.com/developer-verification/guides
- https://developer.android.com/developer-verification/guides/faq
- https://developer.android.com/developer-verification/guides/limited-distribution
- https://developer.apple.com/support/compare-memberships/

**Pustaka [diperiksa sendiri lewat npm, 16 Des 2026]**

- https://mediabunny.dev (1.66.8), https://www.npmjs.com/package/@ffmpeg/core (0.12.10), https://www.npmjs.com/package/wavesurfer.js (8.1.2), https://www.npmjs.com/package/@capacitor/core (9.2.0)

**Pemrosesan media [riset]**

- https://ffmpegwasm.netlify.app/docs/performance, https://ffmpegwasm.netlify.app/docs/faq, https://github.com/ffmpegwasm/ffmpeg.wasm/blob/main/Dockerfile
- https://github.com/mdn/browser-compat-data (8.1.13, 15 Des 2026)
- https://mediabunny.dev/guide/supported-formats-and-codecs, https://mediabunny.dev/guide/converting-media-files
- https://developers.google.com/speed/webp/docs/riff_container
- https://www.rfc-editor.org/rfc/rfc7845.html
- https://github.com/nieyuyao/webp-wasm, https://github.com/AlenVelocity/wa-sticker-formatter
- https://developer.android.com/jetpack/androidx/releases/media3, https://developer.android.com/media/platform/supported-formats
