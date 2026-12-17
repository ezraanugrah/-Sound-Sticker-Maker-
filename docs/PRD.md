# PRD — Sound Sticker Maker

| | |
|---|---|
| Versi dokumen | 0.1 (draf Phase 1) |
| Tanggal | 16 Desember 2026 |
| Status | Platform disetujui 16 Des 2026. Versi 1.0.0 dibangun dan dirilis 16 Des 2026. K2 sampai K4 dijalankan sesuai usulan; masih bisa diubah pemilik proyek. |
| Dokumen terkait | [Kelayakan teknis](TECHNICAL_FEASIBILITY.md) · [Integrasi WhatsApp](WHATSAPP_INTEGRATION.md) · [Arsitektur](ARCHITECTURE.md) · [Roadmap](ROADMAP.md) · [Pengujian](TESTING.md) |

## 1. Ringkasan produk

Sound Sticker Maker mengubah video milik pengguna menjadi **stiker WhatsApp bergerak yang punya suara pilihan pengguna sendiri**, lalu memasukkannya ke WhatsApp lewat jalur resmi untuk aplikasi stiker.

Semua pemrosesan terjadi di perangkat pengguna. Aplikasinya gratis, tanpa akun, tanpa iklan, tanpa watermark, tanpa batas pemakaian buatan.

## 2. Latar belakang

- WhatsApp mulai menggulirkan *sound stickers* (stiker bersuara) ke sebagian pengguna sejak akhir November 2026.
- Pada **10 Desember 2026** WhatsApp membuka jalur resmi bagi aplikasi stiker pihak ketiga untuk menyertakan satu suara pada setiap stiker (lihat [WHATSAPP_INTEGRATION.md](WHATSAPP_INTEGRATION.md)).
- Editor bawaan WhatsApp sudah bisa membuat stiker bersuara dari video, tetapi menurut laporan pers belum tersedia untuk semua akun. Sound Sticker Maker menawarkan kontrol sendiri: potong video, crop, potong suara, atur posisi dan volume suara, pratinjau, dan koleksi stiker yang tersimpan di perangkat.

## 3. Tujuan dan bukan tujuan

**Tujuan**

1. Pengguna bisa membuat satu stiker bergerak bersuara dari video dan audio miliknya dalam beberapa menit, tanpa mendaftar.
2. Hasilnya **selalu lolos aturan resmi WhatsApp** (ukuran, durasi, format) sebelum diekspor.
3. Stiker benar-benar masuk ke WhatsApp lewat mekanisme resmi, bergerak, dan suara pilihan pengguna terdengar saat stiker diketuk.
4. Video dan audio pengguna tidak pernah meninggalkan perangkatnya.

**Bukan tujuan**

- Mengunduh video dari TikTok, Instagram, atau media sosial lain. Pengguna membawa file yang sudah ada di perangkatnya.
- Galeri stiker publik, akun, komentar, atau fitur sosial lain.
- Editor video umum (teks, filter, transisi, banyak klip).
- Menghapus latar belakang video. (Bisa dipertimbangkan nanti, bukan bagian rilis pertama.)

## 4. Pengguna sasaran

Pengguna WhatsApp di Indonesia, terutama pengguna Android, yang ingin membuat stiker lucu atau stiker musik dari potongan video dan suara yang sudah mereka miliki. Tidak perlu pengalaman mengedit video. Kebanyakan memakai ponsel kelas menengah dengan satu tangan.

## 5. Aturan resmi WhatsApp yang membentuk produk

Aturan ini bukan pilihan desain. Aplikasi wajib memenuhinya, kalau tidak WhatsApp menolak seluruh pack. Rincian dan sumbernya ada di [WHATSAPP_INTEGRATION.md](WHATSAPP_INTEGRATION.md).

| Hal | Aturan resmi | Akibatnya untuk produk |
|---|---|---|
| Gambar stiker bergerak | Animated WebP, tepat 512 × 512 px, paling besar 500 KB, paling lama 10 detik, tiap frame minimal 8 ms | Video selalu dipotong jadi persegi, dikecilkan, dan dikompresi otomatis sampai muat |
| Suara stiker | File terpisah: Opus dalam Ogg (`.opus`) atau AAC (`.m4a`), paling besar 256 KB, paling lama 10 detik | Audio dikonversi dan dipotong otomatis. WebP tidak bisa berisi audio |
| Pack | Stiker dikirim per *pack*: 3 sampai 30 stiker, semuanya bergerak atau semuanya diam | Aplikasi perlu koleksi/pack. Satu stiker saja tidak bisa ditambahkan ke WhatsApp |
| Ikon pack | PNG 96 × 96 px, paling besar 50 KB | Dibuat otomatis dari frame pertama salah satu stiker |
| Emoji | 1 sampai 3 emoji per stiker | Diisi otomatis, bisa diganti pengguna |
| Cara masuk ke WhatsApp | Hanya dari **aplikasi** Android atau iOS, dengan persetujuan pengguna di dalam WhatsApp | Website saja tidak bisa mengekspor (lihat [ARCHITECTURE.md](ARCHITECTURE.md)) |
| Versi WhatsApp | Android 2.26.48.10 ke atas, iOS 2.26.48.23 ke atas | Aplikasi memeriksa versi dan memberi tahu bila terlalu lama |
| Cara suara diputar | Suara diputar saat orang **mengetuk** stiker, bukan otomatis | Pratinjau meniru perilaku ini |

## 6. Alur pengguna

Alur dari brief disesuaikan dengan aturan pack di atas.

1. Pengguna membuka Sound Sticker Maker.
2. Pengguna memilih video dari penyimpanan (ketuk untuk memilih, atau seret-lepas di layar besar). Aplikasi menampilkan informasi video.
3. Audio asli video langsung dibuang. Pengguna melihat tanda "Suara asli dimatikan".
4. Pengguna memilih file audio sendiri. Bentuk gelombangnya (waveform) tampil.
5. Pengguna memotong video (paling lama 10 detik) dan mengatur area crop persegi.
6. Pengguna memotong audio, mengatur kapan suara mulai, dan mengatur volume.
7. Pengguna melihat pratinjau: stiker berulang seperti di WhatsApp, suara diputar saat stiker diketuk.
8. Pengguna menekan **Save Sticker**. Aplikasi mengonversi, mengompresi, memeriksa semua aturan, lalu menyimpan stiker ke koleksi di perangkat dengan nama pilihan pengguna.
9. Setelah pack berisi paling sedikit 3 stiker, tombol **Export to WhatsApp** aktif. WhatsApp terbuka dan meminta pengguna mengonfirmasi penambahan pack.
10. Aplikasi menampilkan hasilnya: berhasil ditambahkan, dibatalkan, atau ditolak beserta alasannya.

Dari langkah 8 pengguna juga bisa mengunduh file stikernya (`.webp`) dan file suaranya (`.opus`).

## 7. Kebutuhan fungsional

Prioritas: **W** = wajib untuk rilis pertama, **S** = sebaiknya ada, **N** = nanti.

### A. Video Upload

| ID | Kebutuhan | Prioritas | Kriteria diterima |
|---|---|---|---|
| A1 | Memilih video MP4, MOV, atau WebM dari penyimpanan | W | Ketiga format bisa dibuka bila perangkat mampu memutar isinya |
| A2 | Seret-lepas file ke area unggah (layar besar) | W | File yang dilepas diperlakukan sama dengan file yang dipilih |
| A3 | Menampilkan informasi video: nama, durasi, resolusi, ukuran file | W | Angka yang tampil cocok dengan file |
| A4 | Menolak file yang bukan video atau tidak bisa dibaca perangkat | W | Pesan yang jelas menyebut alasannya; aplikasi tidak macet |
| A5 | Video tidak disalin ke server | W | Tidak ada permintaan jaringan yang membawa isi file |
| A6 | File video paling besar 50 MB (keputusan pemilik proyek, 16 Des 2026) | W | File di atas 50 MB ditolak sebelum dibaca, dengan pesan yang menyebut ukuran file dan batasnya. File sampai 50 MB dibuka seperti biasa |

### B. Auto Mute

| ID | Kebutuhan | Prioritas | Kriteria diterima |
|---|---|---|---|
| B1 | Audio asli video dibuang otomatis | W | File stiker hasil tidak mengandung audio; pratinjau tidak pernah memutar audio asli |
| B2 | Audio asli tidak tercampur dengan audio pilihan | W | File suara hasil hanya berisi audio pilihan pengguna |
| B3 | Membuang audio tidak mengubah gambar | W | Gambar hanya berubah karena crop, pengecilan, dan kompresi yang memang diperlukan |

### C. Custom Audio

| ID | Kebutuhan | Prioritas | Kriteria diterima |
|---|---|---|---|
| C1 | Memilih audio dari penyimpanan: MP3, WAV, M4A, AAC, Opus | W | Tiap format terbaca bila perangkat mampu; kalau tidak, pesan yang jelas |
| C2 | Mengganti dan menghapus audio pilihan | W | Stiker tanpa audio tetap bisa disimpan sebagai stiker bergerak biasa |
| C3 | Mengatur volume | W | Perubahan terdengar di pratinjau dan ada di file hasil |
| C4 | Menampilkan waveform | W | Waveform sesuai isi audio dan menandai bagian yang dipakai |
| C5 | Menyamakan kenyaringan otomatis (normalisasi) | S | Suara hasil tidak jauh lebih keras atau pelan dari stiker lain, sesuai anjuran WhatsApp |

### D. Video Editor

| ID | Kebutuhan | Prioritas | Kriteria diterima |
|---|---|---|---|
| D1 | Trim: memilih awal dan akhir. Satu stiker paling lama 10 detik; sejak 1.1.0 klip dibagi menjadi 2 atau 3 stiker berurutan (sampai 29,7 detik di 1.1.0, 30 detik sejak 1.1.1, 25 detik sejak 1.1.5); sejak 1.1.5 klip panjang juga bisa menjadi 1 stiker yang diputar lebih cepat | W | Hasil mulai dan berakhir pada titik yang dipilih; tiap stiker lanjutan mulai tepat di akhir stiker sebelumnya |
| D2 | Crop persegi yang bisa digeser dan diperbesar | W | Objek tidak gepeng; perbandingan sisi objek tetap |
| D3 | Resize otomatis ke 512 × 512 px | W | Hasil selalu tepat 512 × 512 |
| D4 | Timeline sederhana dengan cuplikan gambar | W | Pegangan awal/akhir bisa digeser dengan jari |
| D5 | Peringatan frame pertama | S | WhatsApp berhenti di frame pertama setelah berulang; aplikasi menampilkan frame pertama agar pengguna bisa memilih titik awal yang bagus |

### E. Audio Editor

| ID | Kebutuhan | Prioritas | Kriteria diterima |
|---|---|---|---|
| E1 | Trim audio, paling lama 10 detik | W | Hasil hanya berisi bagian yang dipilih |
| E2 | Menentukan kapan suara mulai terhadap awal animasi | W | Jeda di awal ikut masuk ke file suara |
| E3 | Volume | W | Sama dengan C3 |
| E4 | Play dan pause audio | W | Bisa diputar terpisah dari video |
| E5 | Tombol "samakan durasi dengan video" | S | Sekali tekan, panjang suara mengikuti panjang animasi |

### F. Live Preview

| ID | Kebutuhan | Prioritas | Kriteria diterima |
|---|---|---|---|
| F1 | Pratinjau animasi hasil crop dan trim | W | Sama dengan yang akan diekspor |
| F2 | Pratinjau suara pilihan | W | Posisi, potongan, dan volume sama dengan file hasil |
| F3 | Play, pause, replay, loop | W | Berfungsi dengan sentuhan dan keyboard |
| F4 | Menampilkan durasi video dan durasi suara | W | Angka cocok dengan hasil |
| F5 | Menampilkan perkiraan ukuran file | W | Setelah konversi, ukuran sebenarnya yang tampil |
| F6 | Mode "seperti di WhatsApp": suara baru bunyi saat stiker diketuk | S | Meniru perilaku resmi |

### G. Sticker Converter

| ID | Kebutuhan | Prioritas | Kriteria diterima |
|---|---|---|---|
| G1 | Video menjadi Animated WebP 512 × 512 | W | File terbaca sebagai WebP bergerak, lebih dari satu frame |
| G2 | Kompresi otomatis sampai muat 500 KB | W | Tidak pernah menghasilkan file di atas batas; kualitas setinggi yang masih muat |
| G3 | Audio menjadi `.opus` (Opus dalam Ogg, mono, 48 kHz) | W | Lolos pemeriksaan yang sama dengan pemeriksaan WhatsApp; tanpa celah waktu |
| G4 | Pemeriksaan semua aturan sebelum ekspor | W | Aturan di bagian 5 diperiksa satu per satu; yang gagal dijelaskan ke pengguna |
| G5 | Batas aman | W | Animasi dan suara dibatasi sedikit di bawah 10 detik agar pembulatan tidak membuatnya ditolak |
| G6 | Indikator progres dan tombol batal | W | Progres bergerak; batal menghentikan proses tanpa merusak data |
| G7 | Suara cadangan `.m4a` | N | Hanya bila uji perangkat menunjukkan `.opus` bermasalah |

### H. Save Sticker

| ID | Kebutuhan | Prioritas | Kriteria diterima |
|---|---|---|---|
| H1 | Menyimpan stiker ke koleksi di perangkat | W | Masih ada setelah aplikasi ditutup dan dibuka lagi |
| H2 | Memberi nama stiker | W | Nama tampil di koleksi dan dipakai sebagai nama file |
| H3 | Mengunduh file animasi (`.webp`) | W | File hasil unduhan sama dengan yang tersimpan |
| H4 | Mengunduh file suara (`.opus`) | W | Sama |
| H5 | Menghapus stiker dari koleksi | W | Pack diperbarui |
| H6 | Mengunduh pack sebagai ZIP beserta keterangannya | S | Berisi semua stiker, suara, ikon, dan daftar isi |

### I. Export to WhatsApp

| ID | Kebutuhan | Prioritas | Kriteria diterima |
|---|---|---|---|
| I1 | Menambahkan pack ke WhatsApp lewat mekanisme resmi | W | **Dibuktikan di ponsel nyata**, bukan simulasi |
| I2 | Suara tetap terhubung dengan stikernya | W | Di WhatsApp, mengetuk stiker memutar suara pilihan pengguna |
| I3 | Menampilkan hasil: berhasil, dibatalkan, atau ditolak beserta alasan dari WhatsApp | W | Pesan sesuai jawaban WhatsApp |
| I4 | Memeriksa WhatsApp terpasang dan versinya cukup baru | W | Bila tidak, pengguna diberi tahu dan diarahkan memperbarui |
| I5 | Mendukung WhatsApp biasa dan WhatsApp Business | S | Pengguna bisa memilih bila keduanya terpasang |
| I6 | Memperbarui pack yang sudah ditambahkan saat isinya berubah | W | Stiker baru muncul di WhatsApp tanpa menambah pack dari awal |
| I7 | Tombol ekspor tidak pernah palsu | W | Di tempat yang tidak bisa mengekspor, tombol diganti penjelasan jujur dan jalan keluarnya |

### J. Pack (ditambahkan karena aturan resmi)

| ID | Kebutuhan | Prioritas | Kriteria diterima |
|---|---|---|---|
| J1 | Stiker tersimpan otomatis masuk ke satu pack bawaan | W | Pengguna tidak perlu mengerti konsep pack untuk mulai |
| J2 | Penunjuk "x dari 3 stiker" sebelum ekspor aktif | W | Jelas kenapa tombol ekspor belum aktif |
| J3 | Ikon pack dan emoji diisi otomatis | W | Lolos aturan tanpa campur tangan pengguna |
| J4 | Nama pack bisa diubah | S | Tampil di WhatsApp |
| J5 | Lebih dari satu pack | N | Bila koleksi melebihi 30 stiker |

## 8. Kebutuhan non-fungsional

| Hal | Kebutuhan |
|---|---|
| Privasi | Video dan audio diproses di perangkat. Tidak ada unggahan, tidak ada analitik pihak ketiga, tidak ada pelacak |
| Kecepatan | Sasaran awal: stiker 5 detik selesai dikonversi dalam 30 detik di ponsel Android kelas menengah. Angka ini harus dibuktikan di Phase 4 |
| Memori | Tidak memuat seluruh video ke memori. Aplikasi tidak boleh tertutup sendiri saat memproses video ponsel biasa (1080p) |
| Tanpa internet | Setelah terpasang, membuat dan menyimpan stiker berjalan tanpa internet |
| Ketahanan | File rusak, format tak didukung, memori habis, dan pembatalan ditangani dengan pesan yang jelas |
| Aksesibilitas | Kontras teks cukup, target sentuh minimal 44 px, semua tombol punya label, bisa dipakai dengan keyboard di layar besar |
| Bahasa | Sejak 1.1.0: Bahasa Indonesia saja, atas permintaan pemilik proyek (16 Des 2026). Versi 1.0.x berbahasa Inggris seperti label di brief ("Save Sticker", "Export to WhatsApp") |

## 9. Arah desain

Rincian desain dikerjakan di Phase 2. Arah dari brief:

- Warna: utama ungu `#8B5CF6`, kedua pink `#EC4899`, latar `#0B0B0F`, kartu `#18181F`, teks utama putih, teks kedua abu-abu.
- Huruf Inter, sudut membulat, gradien seperlunya, interaksi kecil yang halus, tidak ramai.
- Layar editor: header dengan logo dan nama, area unggah video, area unggah audio, pratinjau stiker, timeline video, waveform dan timeline audio, kontrol video, kontrol audio, tombol Save Sticker, tombol Export to WhatsApp, indikator progres, tombol Reset.
- Ponsel: susunan vertikal, tombol utama di bawah agar terjangkau satu tangan.

## 10. Batasan proyek

Tanpa API berbayar, tanpa batas pemakaian buatan, tanpa watermark, tanpa registrasi, tanpa login, tanpa langganan, tanpa iklan, tanpa database yang tidak perlu, tanpa penyimpanan cloud yang tidak perlu, tanpa pengunduh media sosial, tanpa galeri publik, tanpa fitur yang tidak berkaitan. Pemrosesan lokal dan privasi pengguna diutamakan.

Hak atas konten: WhatsApp mensyaratkan stiker yang legal dan suara yang dibuat sendiri atau yang haknya dimiliki pengguna. Aplikasi menampilkan pengingat singkat tentang ini sebelum ekspor.

## 11. Ukuran keberhasilan rilis pertama

Rilis pertama dianggap selesai bila keenam hal ini terbukti di ponsel nyata (lihat [TESTING.md](TESTING.md)):

1. Stiker berhasil masuk ke WhatsApp.
2. Stiker bergerak.
3. Audio asli video tidak terdengar.
4. Audio pilihan pengguna diputar sesuai mekanisme WhatsApp.
5. Stiker bisa dikirim dalam percakapan.
6. Penerima bisa memutar suaranya di perangkat yang mendukung.

## 12. Asumsi dan keputusan yang masih terbuka

| No | Hal | Usulan | Status |
|---|---|---|---|
| K1 | Platform akhir | Editor berbasis web yang dibungkus menjadi aplikasi Android; lihat [ARCHITECTURE.md](ARCHITECTURE.md) | **Disetujui pemilik proyek, 16 Des 2026** |
| K2 | Pack minimal 3 stiker | Pengguna membuat 3 stiker dulu; aplikasi menunjukkan "x dari 3" | Dijalankan sesuai usulan di versi 1.0.0 |
| K3 | iPhone | Ditunda sampai versi Android terbukti; butuh Xcode dan biaya Apple | Ditunda; tidak ada di versi 1.0.0 |
| K4 | Cara membagikan aplikasi Android | File APK dulu, Google Play setelah stabil | Dijalankan sesuai usulan: APK di halaman Releases GitHub |
| K5 | Sinkron suara dan animasi di dalam WhatsApp | Belum diketahui apakah animasi mulai ulang saat suara diputar; diuji di perangkat nyata | Risiko terbuka |
