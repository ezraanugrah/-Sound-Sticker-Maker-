# Rilis — Sound Sticker Maker

| | |
|---|---|
| Versi terakhir | Website dan APK: 1.2.1, 18 Desember 2026 |
| Website | https://sound-sticker-maker.vercel.app (otomatis dari cabang `main`) |
| Aplikasi Android | File APK di halaman [Releases](https://github.com/ezraanugrah/-Sound-Sticker-Maker-/releases) |
| Aplikasi iPhone | Belum ada. iPhone hanya memasang aplikasi dari App Store (atau TestFlight), dan itu butuh akun Apple Developer serta Xcode; komputer ini hanya punya Command Line Tools. Di website, pilihan `.ipa` ditandai "belum tersedia". Keputusan pemilik proyek, 18 Desember 2026: "Pakai website dulu", jadi pengguna iPhone memakai website dan versi iPhone tidak dikerjakan dulu |
| Rilis lama | Atas permintaan pemilik proyek ("hapus versi lama update versi terbaru saja", lalu "Ya, hapus semua"), rilis 1.0.0, 1.0.1, 1.1.2, 1.1.4, dan 1.1.5 dihapus dari halaman Releases pada 18 Desember 2026, lalu 1.2.0 saat 1.2.1 terbit ("apk apk yang sebelumnya udah ada itu hapus saja jadi cukup versi terbaru", "yang bagian assets"). Hanya rilis terbaru yang ditampilkan. Tag versinya (`v1.0.0` dan seterusnya) tetap ada, dan salinan APK lamanya ada di folder `apk/` di komputer pemilik proyek (tidak masuk repository) |

## 1. Kunci tanda tangan aplikasi Android

Setiap pembaruan aplikasi Android harus ditandatangani dengan kunci yang sama. Bila kunci hilang, pembaruan tidak bisa dipasang di atas versi lama: pengguna harus menghapus aplikasi dulu, dan koleksi stikernya ikut terhapus.

| | |
|---|---|
| Lokasi kunci | `~/.android-keys/sound-sticker-maker.jks` di komputer pemilik proyek |
| Lokasi kata sandi | `~/.android-keys/sound-sticker-maker.properties` (hanya bisa dibaca pemilik komputer) |
| Sidik jari SHA-256 | `6C:96:58:19:98:09:CB:64:DB:4A:E6:2F:0B:F7:30:9F:70:BC:58:1A:56:3F:8A:3F:15:6F:17:53:A8:0B:9D:2E` |
| Dibuat | 16 Desember 2026, berlaku 30 tahun |

**Kedua file itu tidak pernah masuk repository dan harus dicadangkan** ke tempat aman (misalnya flashdisk atau pengelola kata sandi). Siapa pun yang memegang keduanya bisa menerbitkan pembaruan atas nama aplikasi ini.

Proyek Android membaca lokasinya dari `android/keystore.properties`, yang juga tidak masuk repository. Isinya satu baris:

```
propertiesFile=/Users/<nama>/.android-keys/sound-sticker-maker.properties
```

Tanpa file itu, `assembleRelease` tetap berjalan tetapi menghasilkan APK yang belum ditandatangani.

## 2. Cara membuat rilis

1. Naikkan `version` di `package.json`, serta `versionCode` dan `versionName` di `android/app/build.gradle`.
2. Jalankan semua pemeriksaan:

   ```bash
   npm run check
   ```

   ```bash
   npm run android:sync
   ```

   ```bash
   cd android && ./gradlew testDebugUnitTest assembleRelease
   ```

3. Periksa APK: tanda tangan (`apksigner verify --print-certs`) dan daftar izin (`aapt2 dump permissions`). Aplikasi ini **tidak boleh** punya izin internet.
4. Jalankan APK di emulator atau ponsel dan buat satu stiker sampai tersimpan.
5. Gabungkan ke `main` (website ikut diperbarui), lalu unggah APK ke halaman Releases dengan tag `v<versi>`.

File APK tidak pernah di-commit.

## 3. Catatan rilis

### 1.2.1 — 18 Desember 2026 (website dan APK)

Permintaan pemilik proyek setelah memakai 1.2.0: muncul "Suara video ini tidak terbaca, jadi stikernya senyap", padahal "suara aslinya harus tetap ada"; di WhatsApp, kategori berisi 1 stiker tampil sebagai 3 stiker ("jangan langsung menjadi 3 stiker cukup 1"); APK-nya "update versi baru saja" dan yang lama dihapus; tombol "Ambil aplikasi Android" menjadi "Unduh Aplikasi" dengan `.apk` dan `.ipa`; dan ekspor harus bisa ke semua jenis WhatsApp.

- **Suara asli video selalu diambil.** Dulu suaranya dibaca dengan membuka file video sekali lagi; di ponsel, file dari galeri kadang hanya bisa dibaca sekali, dan bacaan kedua itulah yang gagal. Sekarang suaranya dibaca dari salinan yang sudah dibuka. Bila cara cepat tetap gagal, ada dua cara cadangan: tiap jalur suara dicoba sendiri-sendiri (video dengan dua jalur suara yang jalur pertamanya AC-3 atau E-AC-3), lalu video diputar tanpa terdengar dengan kecepatan dua kali dan suaranya direkam, sehingga apa pun yang bisa diputar ponsel bisa diambil suaranya (`lib/videosound.ts`, `public/worklets/keep-sound.js`).
- **Tidak ada lagi stiker senyap diam-diam.** Selama suara asli belum terambil, tombol Buat stiker menunggu dan ada tombol **Coba lagi**. Video yang memang tidak punya suara, atau yang suaranya hening dari awal sampai akhir, disebut terus terang; stiker tanpa suara hanya dibuat kalau **Tanpa suara** dipilih.
- **Kategori berisi 1 atau 2 stiker tidak digandakan lagi.** WhatsApp tetap mewajibkan paling sedikit 3 stiker per paket, jadi tempat yang tersisa diisi stiker kosong yang tembus pandang (124 byte, tanpa suara, emoji ⬜, teks "Kosong"), bukan salinan stikermu.
- **Unduh Aplikasi**: di website, tombol "Ambil aplikasi Android" diganti dengan dua pilihan, `.apk` (Android Package) dan `.ipa` (iOS App Store Package, ditandai belum tersedia).
- **Semua WhatsApp resmi**: ekspor sudah bisa ke WhatsApp dan WhatsApp Business, masing-masing dengan tombolnya sendiri, dan tidak diblokir untuk versi lama. WhatsApp di bawah 2.26.48.10 menerima paketnya tanpa suara (menurut dokumentasi resmi WhatsApp), dan aplikasi memberi tahu hal itu.

| | |
|---|---|
| Versi | `versionCode 10`, `versionName "1.2.1"` |
| File | `sound-sticker-maker-1.2.1.apk` (4,1 MB), ditandatangani dengan kunci yang sama |
| SHA-256 file | `78871d560efbc85cecef652d2542e6861da69062f8b0105f6a8a039fc371be34` |

Hasil uji: [TESTING.md](TESTING.md), bagian 6.15.

### 1.2.0 — 18 Desember 2026 (website, lalu APK)

Permintaan pemilik proyek: tata letak "jangan ke bawah gitu ke samping gitu bagus"; "bagian stikerku di kasih bisa buat perkategori", "jangan berpatok 3 stiker tapi bebas"; "setiap kali ada stiker di stikerku langsung bisa ekspor ke whatsApp terus jadi jangan nunggu di perbaharui", "selalu bisa ekspor ke whatsApp"; dan "tidak apa apa jika bagian video ada suaranya, dan juga bagian suara itu hanya opsi kalau video yang kita upload mau ganti suara aslinya". Website tayang lebih dulu ("Situs saja"); APK menyusul atas permintaan "hapus versi lama update versi terbaru saja". Sebelum APK terbit, pemilik proyek mengirim logo baru: "ganti logo apknya gunakan gambar ini".

- **Langkah ke samping.** Di ponsel, langkah 1 Video, 2 Suara, 3 Buat berjejer dan tampil satu per satu: ketuk nama langkah, tekan **Lanjut**, atau geser layar ke samping. Pratinjau video tetap di atas, karena gambar stiker diambil darinya. Di layar lebar ketiganya berdampingan. Kepala halaman satu baris di ponsel.
- **Suara asli video ikut otomatis**, persis sesuai potongan video; pada stiker berurutan tiap stiker membawa potongan suaranya sendiri. **Ganti suara** untuk mengganti suara asli dengan file lain, **Tanpa suara** untuk stiker senyap.
- **Kategori.** "Paket" menjadi "Kategori". Di Stikerku kategori berjejer ke samping; di hasil stiker, kategorinya dipilih tepat di atas tombol Simpan.
- **Ekspor selalu bisa** selama kategori berisi stiker, berapa pun isinya. Kategori yang sudah ada di WhatsApp dikirim lagi sebagai paket baru dengan pengenal berikutnya (`<id>.2`, `<id>.3`, …), jadi WhatsApp langsung menampilkan jendela tambah dengan isi terbaru; setelah WhatsApp menambahkannya, pengenal lama tidak lagi disediakan aplikasi. Pesan "paling sedikit 3 stiker" diganti kalimat tanpa angka. Paling banyak tetap 30 stiker per kategori (aturan WhatsApp).
- **Logo baru** (`docs/brand/logo.png`): stiker putih bergaris hitam dengan tiga batang suara ungu dan sudut yang terkelupas. Dipakai sebagai ikon aplikasi Android (di atas putih, di dalam lingkaran aman 66 dari 108 dp, jadi tidak terpotong bentuk ikon mana pun; ada juga lapisan satu warna untuk ikon bertema Android 13), di layar pembuka, di pojok kiri atas aplikasi, dan sebagai ikon situs.
- Selain ikon dan layar pembuka, kode Android tidak berubah; yang berubah bagian situs di dalam APK.

| | |
|---|---|
| File | `sound-sticker-maker-1.2.0.apk` (4,1 MB), ditandatangani dengan kunci yang sama |
| SHA-256 file | `640dc17060099cc0431b693e3a9563cd26fb68b90b0f9cfc53b8becd0c756f79` |

Hasil uji: [TESTING.md](TESTING.md), bagian 6.13 dan 6.14. Belum diuji di WhatsApp sungguhan: ekspor ulang kategori yang sudah ada di WhatsApp, dan apa yang terjadi pada paket lamanya.

### 1.1.5 — 17 Desember 2026 (website dan APK)

Permintaan pemilik proyek: "tolong juga untuk durasi stikernya tambahkan menjadi 25 detikan saja dong jangan hanya 10 doang". Satu stiker 25 detik dengan kecepatan biasa tidak mungkin, karena WhatsApp menolak stiker dan suara di atas 10 detik (`ANIMATED_STICKER_TOTAL_DURATION_MAX` dan `SOUND_DURATION_MAX_MS`, 10.000 ms). Pemilik proyek memilih "pilihan 1 stiker dengan video yang dipercepat", lalu menetapkan batasnya: "terserah yang penting tidak lebih dari 50mb dan batas 25 detik saja".

- **Pilihan baru: 1 stiker dipercepat.** Untuk klip lebih dari 10 detik, langkah Video kini menawarkan **3 stiker berurutan** (seperti sebelumnya, tetap pilihan awal) atau **1 stiker dipercepat**. Yang kedua mengambil 80 gambar dari seluruh klip dan menampilkannya dalam 9,9 detik, jadi 25 detik video diputar sekitar 2,5 kali lebih cepat. Pratinjaunya ikut diputar secepat itu.
- **Suara stiker dipercepat tidak ikut dipercepat** dan tetap paling lama 10 detik (batas WhatsApp); bagiannya dipilih di langkah Suara. Pada stiker berurutan, suara tetap bisa sepanjang klip.
- **Paling panjang 25 detik** untuk klip video dan suara (sebelumnya 30). Sependek apa pun boleh. Dari file yang lebih panjang, bagian 25 detiknya dipilih seperti biasa.
- **File suara paling besar 50 MB** (sebelumnya 200 MB), sama dengan video. Pesannya menyebut ukuran file dan batasnya.

| | |
|---|---|
| File | `sound-sticker-maker-1.1.5.apk` (3,9 MB), ditandatangani dengan kunci yang sama |
| SHA-256 file | `9bf78cce45670d3d7be3cea49d6c26b2cb92d87138b410cc46a67d124c1b0a76` |

Hasil uji: [TESTING.md](TESTING.md), bagian 6.12. **Di ponsel pemilik proyek (17 Des 2026):** stiker dari aplikasi 1.1.5 masuk ke WhatsApp dan suaranya berbunyi ([TESTING.md](TESTING.md), bagian 4.3). Belum dilaporkan: jenis stiker yang dicoba (berurutan atau dipercepat), mengirimnya ke orang lain, dan apakah penerima mendengar suaranya.

### 1.1.4 — 17 Desember 2026 (website dan APK)

Permintaan pemilik proyek setelah memakai aplikasi Android di ponselnya: "bisa tapi jangan paling setikit 3 stiker baru bisa ke kirim ke wa, harusnya 1 atau 2 saja bisa", lalu "artinya bebas mau kirim berapa stikernya ke wa".

- **Paket berisi 1 atau 2 stiker kini bisa diekspor.** Batas paling sedikit 3 stiker adalah aturan WhatsApp sendiri (`STICKER_SIZE_MIN = 3` di kode resmi WhatsApp), jadi aplikasi mengirim paket itu bersama salinan stikernya sampai genap 3: satu stiker menjadi A A A, dua stiker menjadi A B A. Salinan hanya berbeda nama file dan membawa suaranya masing-masing. Koleksi di aplikasi tidak bertambah.
- Panel ekspor menjelaskannya dalam satu kalimat bila paket berisi 1 atau 2 stiker. Pesan "Tambah 2 lagi" dihapus.
- Paket kosong tetap tidak bisa diekspor; paling banyak tetap 30 stiker per paket (aturan WhatsApp).

| | |
|---|---|
| File | `sound-sticker-maker-1.1.4.apk` (3,9 MB), ditandatangani dengan kunci yang sama |
| SHA-256 file | `51a8afb46f83e21309856e97ec75354147df0554efabf5a13c320962ed10301e` |

Hasil uji: [TESTING.md](TESTING.md), bagian 6.11. **Belum terbukti:** apakah WhatsApp di ponsel nyata menerima salinan di dalam satu paket.

### 1.1.3 — 17 Desember 2026 (website saja)

Pemilik proyek masih memakai website setelah APK 1.1.2 terbit. Di ponselnya ia menekan lama stiker yang sudah jadi, memilih "Bagikan gambar" dari menu browser, lalu WhatsApp. Yang sampai di WhatsApp hanya link situs dengan gambar hitam: tanpa gerak dan tanpa suara. Atas persetujuan pemilik proyek ("Ya, tambahkan"):

- **Petunjuk di bawah stiker yang sudah jadi** (website saja, tidak di aplikasi Android): "Untuk kirim ke WhatsApp, pakai aplikasi Android. …", dengan tombol **Ambil aplikasi Android** ke halaman Releases.
- **Menu tekan-lama pada gambar stiker dimatikan**, di hasil dan di Stikerku, supaya menu browser "Bagikan gambar" tidak lagi mengirim gambar diam atau hitam. Tombol **Unduh file** tetap ada untuk menyimpan file-nya.

APK tidak diterbitkan untuk versi ini (perubahannya untuk website); `versionCode 6` dan `versionName 1.1.3` sudah ada di kode. Hasil uji: [TESTING.md](TESTING.md), bagian 6.10.

### APK 1.1.2 — 17 Desember 2026

Pemilik proyek mencoba website 1.1.2 di ponselnya: stiker bersuara berhasil dibuat, tetapi "hanya tersimpan di Sound Sticker Maker", tidak bisa dibagikan ke WhatsApp, dan bila dibagikan "malahan kosong yang terkirim". Itu batas website, bukan kesalahan stikernya: WhatsApp hanya menerima paket stiker bersuara dari aplikasi yang terpasang di ponsel ([TECHNICAL_FEASIBILITY.md](TECHNICAL_FEASIBILITY.md), bagian 4). Atas permintaan pemilik proyek ("coba update, jika sudah jangan lupa di push ya"), APK 1.1.2 diterbitkan supaya stiker bisa diekspor ke WhatsApp dari aplikasinya.

| | |
|---|---|
| File | `sound-sticker-maker-1.1.2.apk` (3,9 MB), ditandatangani dengan kunci yang sama |
| SHA-256 file | `e1f4c14a05faa0c25d2ca8d7a5148f7641001de7c5e288b16b1f4c1be8334166` |
| Isi | Sama persis dengan website 1.1.2 (nama file bagian situs di dalam APK sama dengan `out/`). Tidak ada perubahan kode |
| Izin yang diminta | Tidak ada. Aplikasi tidak bisa memakai internet |

Dibanding APK 1.0.1, aplikasi kini membawa semua perubahan website 1.1.0 sampai 1.1.2: bahasa Indonesia saja, layar sederhana, klip sampai 30 detik menjadi 3 stiker, video dibaca dari isinya, dan gambar diambil dari pratinjau. Stiker yang dibuat di website tidak ikut pindah ke aplikasi.

Diuji di emulator Android 14 sebelum diterbitkan: dipasang di atas 1.0.1; satu stiker bersuara dari video 8 detik, lalu klip 30 detik yang menjadi 3 stiker bersuara, semuanya "Lolos aturan WhatsApp" (439 sampai 449 KB); keempatnya tersimpan di satu paket dan panel **Ekspor ke WhatsApp** tampil ([TESTING.md](TESTING.md), bagian 6.9).

**Belum terbukti:** WhatsApp di ponsel nyata menerima paket dan memutar suaranya ([TESTING.md](TESTING.md), bagian 4.5 dan 7).

### 1.1.2 — 16 Desember 2026 (website saja)

Laporan kedua dari ponsel pemilik proyek: video terbuka, tetapi "Buat 3 stiker" berhenti dengan "Stiker 1 dari 3: Video itu tidak bisa diputar di perangkat ini." Ditayangkan ke website hanya setelah disetujui pemilik proyek. APK tidak diterbitkan; `versionCode 5` dan `versionName 1.1.2` sudah ada di kode.

- **Gambar stiker diambil dari video pratinjau itu sendiri.** Sebelumnya video dibuka sekali lagi di pemutar kedua yang tidak terlihat, dan pemutar kedua itulah yang ditolak ponsel. Sekarang perangkat hanya memutar video itu satu kali. Selama stiker dibuat, pratinjau terlihat berjalan cepat melewati klipnya.
- **Aplikasi bekerja dari salinan file.** Saat video dipilih, isinya disalin sekali ke penyimpanan browser, sehingga langkah berikutnya tidak bergantung pada file di galeri atau awan yang bisa berhenti terbaca. File tetap tidak dikirim ke mana pun.
- **Pemutar yang rusak di tengah jalan dibuka ulang sekali**, lalu pekerjaan dilanjutkan.
- **Pratinjau yang gagal diputar langsung memberi pesan** di bawahnya, dengan jenis file dan alasan dari browser sebagai "(Rincian: …)". Sebelumnya kotaknya hanya gelap.
- Editor tetap tersusun (hanya tidak terlihat) saat tab Stikerku dibuka, supaya stiker yang sedang dibuat tetap selesai.

Penyebab pasti di ponsel itu tetap tidak diketahui, dan versi ini belum dicoba di ponsel. Hasil uji: `docs/TESTING.md` bagian 6.8.

### 1.1.1 — 16 Desember 2026 (website saja)

Dua hal yang dilaporkan dan diminta pemilik proyek setelah mencoba 1.1.0 di ponselnya. Ditayangkan ke website lewat pull request, setelah disetujui pemilik proyek. APK tidak diterbitkan; `versionCode 4` dan `versionName 1.1.1` sudah ada di kode.

- **Video MP4 ditolak dengan pesan "Coba file MP4 (H.264) atau WebM".** Penyebab pastinya di ponsel itu tidak diketahui: tidak ada ponsel yang bisa saya periksa. Yang diubah:
  - Jenis file dibaca dari isinya (MP4, MOV, WebM, AVI, …, dan jenis gambarnya: H.264, HEVC, AV1, …), sehingga pesan menyebut sebab yang sesuai dan tidak lagi menyuruh pemilik file MP4 mencoba MP4.
  - Bila video gagal dibuka langsung dari penyimpanan, dicoba sekali lagi dari salinan di memori.
  - Saat stiker dibuat, pratinjau melepas videonya dan menampilkan gambar diam, supaya ponsel yang hanya sanggup memutar satu atau dua video sekaligus tidak kehabisan; pembukaan video untuk mengambil gambar dicoba dua kali.
  - Saat video dipilih, satu gambar benar-benar diminta dari perangkat, sehingga video yang tidak bisa diputar ditolak saat itu juga dengan alasannya.
- **Paling panjang 30 detik, untuk video dan suara** (sebelumnya 29,7). Satu stiker kini memuat 10 detik video. File-nya tetap sedikit di bawah batas 10 detik WhatsApp: gambar dari potongan 10 detik masing-masing tampil sedikit lebih singkat (9,92 detik seluruhnya, tidak ada gambar yang dibuang), dan suaranya berakhir 9,98 detik.

Hasil uji ada di [TESTING.md](TESTING.md), bagian 6.7.

### 1.1.0 — 16 Desember 2026 (website saja)

| | |
|---|---|
| Website | Bagian pertama tayang pukul 15.59 WIB lewat PR #5, yang digabung ke `main` oleh pemilik proyek. Bagian kedua diterbitkan di hari yang sama lewat pull request berikutnya, setelah disetujui pemilik proyek ("Ya, tayangkan") |
| APK | **Tidak diterbitkan.** Pemilik proyek memutuskan menguji lewat website di ponselnya dan meminta APK tidak disiapkan. `versionCode 3` dan `versionName 1.1.0` sudah ada di kode |

Bagian pertama:

- Video ponsel dan video gaya TikTok (potret, H.264 atau HEVC, HDR, `.mov`, laju gambar berubah-ubah) diuji dan terbuka; tidak ada perubahan kode yang diperlukan untuk itu.
- Klip sampai 29,7 detik dibagi menjadi 2 atau 3 stiker berurutan, masing-masing paling lama 9,9 detik dengan potongan suaranya sendiri. Satu stiker 30 detik tidak mungkin: WhatsApp menolak stiker dan suara di atas 10 detik.
- File video bisa dipilih sebagai sumber suara.
- Bahasa Indonesia, dengan pilihan bahasa.

Bagian kedua, atas permintaan pemilik proyek:

- Bahasa Indonesia saja; pilihan bahasa dan teks Inggris dihapus, termasuk pesan yang dibuat di sisi Android.
- Layar disederhanakan: pengaturan yang jarang dipakai dilipat di balik "Pengaturan lain".

Hasil uji ada di [TESTING.md](TESTING.md), bagian 6.6.

### 1.0.1 — 16 Desember 2026

Diterbitkan setelah disetujui pemilik proyek.

| | |
|---|---|
| File | `sound-sticker-maker-1.0.1.apk` (3,9 MB), ditandatangani dengan kunci yang sama |
| SHA-256 file | `10fcf715d68444874bb63ce76cdb5a91106f1eecd9777e645640d62a9ac4879b` |

- File video yang dipilih kini dibatasi paling besar 50 MB. Video yang lebih besar ditolak dengan pesan yang menyebut ukuran file dan batasnya.
- Keterangan "up to 50 MB" ditambahkan di bawah tombol pilih video.

Diuji di emulator Android 14: dipasang di atas versi 1.0.0 (stiker yang sudah tersimpan tetap ada), video 52,5 MB ditolak, video 43,4 MB dibuka dan menjadi stiker ([TESTING.md](TESTING.md), bagian 6.5).

### 1.0.0 — 16 Desember 2026

Rilis pertama.

| | |
|---|---|
| File | `sound-sticker-maker-1.0.0.apk` (3,9 MB) |
| SHA-256 file | `2f35eb3e517c270f179a2ae5508bea97ec3da6dea9e29e38d5bc8268378d901f` |
| Butuh | Android 8 atau lebih baru. Tombol unduh butuh Android 10. Export to WhatsApp butuh WhatsApp 2.26.48.10 atau lebih baru |
| Izin yang diminta | Tidak ada. Aplikasi tidak bisa memakai internet |

- Editor: video menjadi stiker bergerak 512 × 512 yang selalu muat di batas 500 KB; suara pilihan sendiri dengan potong, jeda awal, dan volume; pratinjau gambar dan suara bersama.
- Koleksi dan pack tersimpan di perangkat. Unduh file `.webp` dan `.opus`.
- Aplikasi Android: Export to WhatsApp lewat mekanisme resmi stiker pihak ketiga, termasuk suara per stiker.
- Tanpa akun, iklan, watermark, server, dan pelacak.

Sudah dijalankan di emulator Android 14 sebelum dirilis: membuat, menyimpan, dan mengunduh stiker ([TESTING.md](TESTING.md), bagian 6.4).

**Belum terbukti pada rilis ini:** WhatsApp di ponsel nyata menerima pack dan memutar suaranya. Lihat [TESTING.md](TESTING.md), bagian 4.5 dan 7.
