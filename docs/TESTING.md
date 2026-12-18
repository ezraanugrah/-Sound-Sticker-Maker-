# Pengujian — Sound Sticker Maker

| | |
|---|---|
| Tanggal | 16 Desember 2026, diperbarui 17 Desember 2026 (sampai versi 1.1.5) |
| Status | Aplikasi versi 1.0.0 dan 1.0.1 sudah diuji secara otomatis, di browser, dan di emulator Android (bagian 6). Versi 1.1.0 sampai 1.1.2 diuji secara otomatis dan di browser (6.6 sampai 6.8), versi 1.2.0 di browser (6.13), versi 1.2.1 di browser dan emulator Android (6.15); APK 1.1.2 sampai 1.1.5 juga di emulator Android (6.9 sampai 6.12). Website 1.1.2 sudah membuat stiker bersuara di ponsel pemilik proyek. **Di ponsel pemilik proyek, APK 1.1.5 berhasil memasukkan stiker ke WhatsApp dan suaranya berbunyi** (4.3, 17 Des 2026), dan APK 1.2.1 memasukkan kategori berisi 2 stiker tanpa salinan (4.3, 18 Des 2026); bukti lain dari 4.1 belum dilaporkan (bagian 7) |

## 1. Prinsip

1. **Pengujian WhatsApp hanya sah bila dilakukan di ponsel nyata dengan WhatsApp asli.** Mock, simulasi, dan pemeriksa buatan sendiri tidak pernah dicatat sebagai "berhasil di WhatsApp".
2. Setiap hasil dicatat bersama tanggal, perangkat, versi sistem, dan versi WhatsApp.
3. Yang belum diuji ditulis sebagai belum diuji.
4. File uji hanya memakai video dan audio yang boleh dipakai.

## 2. Percobaan kelayakan Phase 1 (16 Des 2026)

Tujuannya menjawab tiga pertanyaan sebelum ada kode aplikasi. Semua dijalankan di MacBook (Intel i5, 4 inti). **Tidak ada satu pun yang membuktikan WhatsApp menerima hasilnya**; itu tugas Phase 1b.

### 2.1 Apakah video nyata muat di 500 KB?

Alat: ffmpeg 9.0.2 dengan libwebp (pengode yang sama dengan yang dipakai browser), 512 × 512 piksel, tanpa audio. Tiga klip: rekaman nyata 4K 60 fps seekor elang dengan gerakan kamera ringan, animasi layar yang halus, dan klip buatan penuh bintik acak sebagai kasus terburuk.

Ukuran file dalam KB. **Tebal** = muat di batas 500 KB.

| Klip | Durasi | Gambar per detik | Kualitas 15 | Kualitas 30 | Kualitas 45 | Kualitas 60 | Kualitas 75 |
|---|---|---|---|---|---|---|---|
| Rekaman nyata | 3 s | 15 | **190** | **269** | **375** | **491** | 652 |
| Rekaman nyata | 5 s | 12 | **238** | **348** | **494** | 647 | 876 |
| Rekaman nyata | 5 s | 15 | **274** | **401** | 584 | 778 | 1062 |
| Rekaman nyata | 8 s | 10 | **311** | **453** | 648 | 860 | 1181 |
| Rekaman nyata | 10 s | 10 | **408** | 588 | 830 | 1088 | 1479 |
| Rekaman nyata | 10 s | 12 | **450** | 673 | 970 | 1276 | 1738 |
| Rekaman nyata | 10 s | 15 | 524 | 789 | 1157 | 1529 | 2109 |
| Animasi layar | 5 s | 15 | **211** | **262** | **317** | **372** | **467** |
| Animasi layar | 10 s | 15 | **347** | **427** | 511 | 591 | 755 |
| Bintik acak | 5 s | 10 | **346** | 651 | 1080 | 1571 | 2205 |
| Bintik acak | 10 s | 10 | 701 | 1313 | 2173 | 3158 | 4431 |

Yang terbaca dari angka ini:

- Ukuran file hampir sebanding dengan jumlah gambar. Tiap gambar dikompresi sendiri-sendiri, jadi 10 detik butuh ruang dua kali 5 detik.
- Rekaman nyata **sampai 5 detik** muat dengan kualitas baik (kualitas 45 sampai 60).
- Rekaman nyata **10 detik** hanya muat pada 10 sampai 12 gambar per detik dengan kualitas rendah (sekitar 15 sampai 22). Saya membandingkan gambar yang sama pada empat tingkat kualitas: pada kualitas 15 terlihat kotak-kotak saat diperbesar tetapi objek masih jelas, pada kualitas 30 sudah layak, pada 45 ke atas bagus.
- Video yang sangat ramai detailnya bisa **tidak muat sama sekali** pada 10 detik. Aplikasi harus menurunkan jumlah gambar per detik lebih jauh atau meminta pengguna memendekkan klip.
- Animasi yang halus muat dengan mudah.

File hasil diperiksa dengan `webpinfo` dan `webpmux` (alat resmi libwebp): sah, 512 × 512, bergerak, durasi total sesuai (contoh: 50 gambar, 5.000 ms, tiap gambar 100 ms).

Yang **tidak** terbukti: video TikTok atau Instagram yang banyak gerak cepat belum diuji. Klip uji hanya tiga.

### 2.2 Apakah audio bisa diubah ke format suara resmi?

Alat: resep ffmpeg dari README resmi, diterapkan pada audio AAC stereo 44,1 kHz sepanjang 10 detik. Hasil diperiksa dengan skrip yang meniru pemeriksaan di kode contoh resmi WhatsApp (tanda `OggS` dan `OpusHead`, durasi dari cap waktu halaman terakhir) ditambah pemeriksaan celah cap waktu per halaman.

| Keluaran | Ukuran | Durasi terbaca | Celah cap waktu | Lolos aturan? |
|---|---|---|---|---|
| `.opus` mono 32 kbps (resep resmi) | 36,5 KB | 10,000 s | tidak ada | Ya |
| `.opus` mono 64 kbps | 71 KB | 10,000 s | tidak ada | Ya |
| `.opus` stereo 96 kbps | 107 KB | 10,000 s | tidak ada | Ya |
| `.m4a` 64 kbps tanpa `-use_editlist 0` | 83 KB | 10,00 s | — | **Tidak**: ada edit list |
| `.m4a` 64 kbps dengan `-use_editlist 0` (resep resmi) | 83 KB | 10,01 s | — | **Meragukan**: tanpa edit list, tetapi durasinya melewati 10 detik dan laju sampelnya menjadi 96 kHz |

Yang terbaca:

- Ukuran suara bukan masalah. Suara 10 detik hanya sekitar 37 KB, jauh di bawah batas 256 KB.
- Jalur `.opus` bersih. Jalur `.m4a` punya dua jebakan, jadi `.opus` dipakai sebagai format utama, sesuai anjuran WhatsApp.
- Audio tepat 10 detik berisiko ditolak karena pembulatan. Aplikasi membatasi suara dan animasi sedikit di bawah 10 detik (kebutuhan G5 di PRD).

### 2.3 Apakah browser bisa membuat kedua file tanpa pustaka besar?

Dijalankan di Chromium 156 (mesin yang sama dengan WebView Android), tanpa ffmpeg:

| Percobaan | Hasil |
|---|---|
| Stiker bergerak: tiap gambar dikode oleh pengode WebP bawaan browser, lalu dirangkai jadi satu file oleh perangkai kecil buatan sendiri | 60 gambar 512 × 512 pada 12 gambar per detik: 287 KB, 414 KB, dan 596 KB pada tiga tingkat kualitas. **Sekitar 23 ms per gambar**, jadi 5 detik selesai dalam kira-kira 1,5 detik |
| Pemeriksaan stiker oleh pembaca gambar bawaan browser | 60 gambar, bergerak, 512 × 512, total 4.980 ms, tiap gambar 83 ms |
| Pemeriksaan stiker oleh `webpinfo` dan `webpmux` di Mac | Sah, 512 × 512, bergerak |
| Suara: pengode Opus bawaan browser, lalu ditulis ke wadah Ogg oleh penulis kecil buatan sendiri | 9,9 detik mono 32 kbps: 40 KB, dikode dalam 61 ms |
| Pemeriksaan suara oleh pembaca audio bawaan browser | 9,9 detik, 48 kHz, mono |
| Pemeriksaan suara dengan logika pemeriksa resmi WhatsApp dan dengan ffmpeg | Lolos, tanpa celah cap waktu, terbaca tanpa galat |

Sebagai pembanding, ffmpeg di Mac yang sama butuh 3,6 sampai 7,3 detik untuk stiker 5 detik.

Yang **tidak** terbukti: kecepatan di ponsel, pemakaian memori, dan browser selain Chromium. Gambar uji untuk percobaan ini buatan, bukan rekaman.

## 3. Rencana pengujian aplikasi (Phase 3 dan 4)

### 3.1 Jenis pengujian

| Jenis | Isi | Alat yang diusulkan |
|---|---|---|
| Unit | Pemeriksa aturan WhatsApp, perangkai WebP, penulis Ogg, hitungan trim dan crop, pencarian kualitas agar muat 500 KB, nama file | Vitest |
| Integrasi | File video dan audio uji masuk, file stiker dan suara keluar, lalu diperiksa `webpinfo`, `webpmux`, dan pemeriksa aturan | Vitest ditambah alat libwebp |
| Komponen | Area unggah, timeline, crop, waveform, tombol, pesan galat | Testing Library |
| End-to-end | Alur lengkap di browser nyata, dari memilih video sampai menyimpan dan mengunduh | Playwright atau panel browser |
| Kinerja dan memori | Waktu konversi dan puncak memori untuk klip 3, 5, dan 10 detik pada 720p, 1080p, dan 4K | Pengukur di aplikasi, alat pengembang, ponsel nyata |
| Perangkat nyata | Aplikasi Android dan WhatsApp asli | Ponsel pemilik proyek |

### 3.2 Daftar uji dari brief

| Yang diuji | Cara | Lulus bila |
|---|---|---|
| Video upload | MP4, MOV, WebM lewat pilih file dan seret-lepas | Terbuka dan informasinya benar |
| Format tidak sah | Gambar, PDF, file rusak, video kosong | Ditolak dengan pesan jelas, aplikasi tetap berjalan |
| Audio upload | MP3, WAV, M4A, AAC, Opus | Terbaca, waveform tampil |
| Auto mute | Video yang punya suara | File stiker tanpa audio; file suara hanya berisi audio pilihan; pratinjau tidak pernah memutar audio asli |
| Trim video | Awal, tengah, akhir; lebih dari 10 detik | Hasil sesuai pilihan; tidak pernah melewati batas |
| Trim audio | Awal, tengah, akhir; lebih dari 10 detik | Sama |
| Sinkron audio | Menggeser awal suara | Jeda di file suara sesuai dalam batas 20 ms |
| Volume | 0 %, 50 %, 100 %, di atas 100 % | Terdengar di pratinjau dan terukur di file hasil; tanpa pecah |
| Crop video | Video tegak, mendatar, persegi; geser dan perbesar | Objek tidak gepeng; hasil 512 × 512 |
| Konversi stiker | Klip 1, 3, 5, 10 detik | Lolos semua aturan stiker |
| Konversi audio | Semua format masukan | Lolos semua aturan suara |
| Kompresi | Klip mudah dan klip ramai detail | Selalu 500 KB atau kurang, atau pesan jujur bahwa klip harus dipendekkan |
| Pratinjau | Play, pause, replay, loop, mode ketuk | Sama dengan file hasil |
| Simpan stiker | Simpan, tutup aplikasi, buka lagi, unduh | Data tetap ada; file unduhan identik |
| Ekspor WhatsApp | Lihat bagian 4 | Enam bukti terpenuhi |
| Ponsel | Lebar 360 px ke atas, Android kelas menengah | Bisa dipakai satu tangan, tidak ada yang terpotong |
| Desktop | Chrome, Edge, Firefox, Safari | Editor dan unduhan berfungsi, atau pesan jelas bila browser tidak mendukung |
| Memori | Video 4K 60 fps, video panjang | Aplikasi tidak tertutup sendiri |
| Penanganan galat | Batal di tengah proses, penyimpanan penuh, izin ditolak, WhatsApp tidak terpasang | Pesan jelas dan aplikasi pulih |

## 4. Uji WhatsApp di perangkat nyata

Hanya pemilik proyek yang bisa menjalankan bagian ini, karena butuh ponsel dan akun WhatsApp sungguhan. Saya menyiapkan aplikasinya, langkah-langkahnya, dan formulir catatannya.

### 4.1 Enam bukti wajib

| No | Bukti | Cara membuktikan |
|---|---|---|
| 1 | Stiker berhasil masuk ke WhatsApp | Pack tampil di laci stiker WhatsApp setelah dikonfirmasi |
| 2 | Stiker bergerak | Terlihat bergerak di laci stiker dan di percakapan |
| 3 | Audio asli video tidak terdengar **saat diganti** | Sejak 1.2.0 suara asli video ikut secara bawaan (permintaan pemilik proyek, 18 Des 2026). Bukti ini berlaku kalau **Ganti suara** dipilih: mengetuk stiker hanya memutar audio pengganti. Video uji sengaja memakai suara asli yang mudah dikenali |
| 4 | Audio pilihan diputar sesuai mekanisme WhatsApp | Suara berbunyi saat stiker diketuk |
| 5 | Stiker bisa dikirim | Terkirim di percakapan nyata |
| 6 | Penerima bisa memutar suaranya | Ponsel kedua dengan WhatsApp versi yang mendukung memutar suara yang sama |

Bukti berupa rekaman layar atau tangkapan layar dari ponsel, disimpan bersama catatan hasil.

### 4.2 Yang juga harus dicatat

- Apakah animasi mulai ulang saat suara diputar, dan berapa kali suara berulang.
- Perilaku pada WhatsApp versi di bawah 2.26.48.10: pack masuk tanpa suara, atau ditolak?
- Perilaku pada WhatsApp Business.
- Menambah stiker keempat ke pack yang sudah ada: apakah muncul di WhatsApp tanpa menambah ulang?
- Menghapus aplikasi: apakah pack hilang dari WhatsApp?
- Meneruskan stiker dan menyimpannya ke favorit: apakah suaranya ikut?
- Penerima di iPhone, bila ada.
- Bila WhatsApp menolak: teks alasan yang dikembalikan, disalin apa adanya.

### 4.3 Formulir catatan hasil

| Tanggal | Ponsel | Android | WhatsApp | Uji | Hasil | Bukti | Catatan |
|---|---|---|---|---|---|---|---|
| 17 Des 2026 | Ponsel Android pemilik proyek (merek dan model tidak dilaporkan) | Tidak dilaporkan | Tidak dicek ulang; pada 16 Des 2026 pemilik proyek memakai 2.26.48.78 | APK 1.1.5 dari halaman Releases, dipasang di ponselnya; stiker dibuat di aplikasi lalu **Ekspor ke WhatsApp** | **Berhasil.** Atas pertanyaan "apakah stikernya masuk ke WhatsApp dan suaranya berbunyi?", jawabannya: "Sudah, berhasil". Jadi bukti 1 (masuk ke WhatsApp) dan bukti 4 (suara pilihan berbunyi) | Laporan di chat, tanpa tangkapan layar atau rekaman | Tidak dilaporkan: jenis stiker yang dicoba (satu, berurutan, atau dipercepat), jumlah stiker di paket, bukti 2, 3, 5, dan 6 |
| 18 Des 2026 | Ponsel Android pemilik proyek (merek dan model tidak dilaporkan) | Tidak dilaporkan | 2.26.49.80 (tampil di aplikasi) | APK 1.2.1 diunduh dari halaman Releases dan dipasang. Video `1000540849.mp4` (15 detik) dibuat jadi 2 stiker berurutan dengan suara asli, disimpan ke kategori baru "Stikerviral", lalu diekspor ke WhatsApp | **Berhasil.** Google Play Protect menyarankan pemindaian; setelah dipindai hasilnya "Aplikasi ini tampak aman", lalu terpasang. Langkah Suara menampilkan "Suara asli video ikut otomatis". Stiker lolos aturan WhatsApp. Jendela tambah WhatsApp hanya menampilkan **2 stiker** pemilik proyek, keduanya dengan tanda suara, dan sesudah ditambahkan, baki stiker WhatsApp juga hanya menampilkan 2 stiker itu. Stiker yang dikirim ke grup tampil bergerak dengan ikon speaker | 20 tangkapan layar yang dikirim pemilik proyek di percakapan, 18 Des 2026 pukul 10.56–11.08 | Stiker kosong pengisi paket (1.2.1) tidak terlihat di WhatsApp sungguhan, sesuai tujuannya. Belum dilaporkan: apakah suaranya terdengar saat stiker diketuk, dan apakah penerima di ponsel lain mendengarnya |

### 4.4 Uji Phase 1b: aplikasi uji ekspor

Aplikasi uji ada di [spike/export-proof](../spike/export-proof/README.md). Nama di ponsel: **Uji Stiker Suara**. Isinya tiga pack uji:

| Pack | Isi | Tujuan |
|---|---|---|
| SSM Uji Aman | A1, A2, A3: gambar 3 detik dengan suara 3 detik | Jalur dasar |
| SSM Uji Batas | B1: gambar dan suara 9,9 detik. B2: gambar 2 detik, suara 9,9 detik. B3: tanpa suara | Mendekati batas durasi; campuran |
| SSM Uji Tanpa Suara | Gambar yang sama dengan Uji Aman, tanpa suara | Pembanding bila pack bersuara ditolak |

Cara mengenali suara:

- **Suara pilihan** (yang harus terdengar): "Suara pilihan A satu" dan seterusnya, dengan bunyi bip setiap detik.
- **Suara asli video** (yang tidak boleh terdengar): "Ini suara asli video. Kalau terdengar di WhatsApp, berarti gagal."
- Angka kuning di stiker naik setiap detik. Bandingkan dengan bunyi bip untuk melihat apakah gambar dan suara seirama.

**Langkah di ponsel**

1. Perbarui WhatsApp lewat Play Store. Versinya terlihat di WhatsApp: Setelan, Bantuan, Info aplikasi. Minimal 2.26.48.10.
2. Pasang APK uji, lalu buka **Uji Stiker Suara**. Bagian "WhatsApp di ponsel ini" harus menyebut versi cukup.
3. Di kartu **SSM Uji Aman**, tekan ▶ Suara untuk mendengar suara pilihan, lalu tekan **Tambahkan ke WhatsApp** dan setujui di WhatsApp.
4. Kembali ke aplikasi uji. Baca baris "Status" dan "Jawaban terakhir" di kartu itu.
5. Buka WhatsApp, buka chat dengan diri sendiri, buka panel stiker, cari pack SSM Uji Aman.
6. Periksa bukti 1 sampai 4: pack ada, stiker bergerak, ketuk stiker dan dengarkan.
7. Kirim satu stiker ke kontak lain (bukti 5). Minta ia mengetuknya dan menyebutkan apa yang terdengar (bukti 6).
8. Ulangi langkah 3 sampai 6 untuk **SSM Uji Batas** dan **SSM Uji Tanpa Suara**.
9. Di aplikasi uji, tekan **Salin laporan** atau **Bagikan laporan** dan kirimkan hasilnya. Laporan berisi versi WhatsApp, jawaban WhatsApp, dan daftar file yang diambil WhatsApp. Tidak ada data pribadi di dalamnya.

Bila bisa, rekam layar saat langkah 6 dan 7.

**Yang dicatat khusus di uji ini**

| Pertanyaan | Jawaban |
|---|---|
| Apakah ada tanda suara pada stiker di panel dan di chat? | |
| Suara diputar otomatis atau hanya saat diketuk? | |
| Berapa kali suara berulang? | |
| Apakah animasi mulai ulang saat suara diputar? Angka dan bip seirama? | |
| B1 (9,9 detik): diterima? Suara diputar sampai habis? | |
| B2 (gambar 2 detik, suara 9,9 detik): apakah gambar terus berulang selama suara berbunyi? | |
| B3 (tanpa suara) di pack yang sama: tampil normal? | |
| Di catatan akses, apakah file `.opus` diambil WhatsApp? | |

**Hasil**

| Tanggal | Ponsel | Android | WhatsApp | Pack | Jawaban WhatsApp | Bukti 1–6 | Catatan |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

Aplikasi uji ini tidak dijalankan di ponsel. Jalur yang sama kemudian terbukti dengan aplikasi yang dirilis: hasilnya di 4.3.

**Yang sudah diperiksa di Mac sebelum APK diserahkan (16 Des 2026)**

| Pemeriksaan | Hasil |
|---|---|
| Aplikasi ter-build menjadi APK | Berhasil (2,9 MB) |
| Izin yang diminta APK | Tidak ada sama sekali, termasuk internet |
| Penyedia data stiker terdaftar dengan izin baca `com.whatsapp.sticker.READ` | Ya |
| File uji di dalam APK sama persis dengan file yang diperiksa | Ya, ukuran byte sama dan tidak dikompres ulang |
| Semua stiker uji: 512 × 512, bergerak, di bawah 500 KB, paling lama 9,9 detik, tiap gambar minimal 66 ms | Lolos (`webpinfo`, `webpmux`) |
| Semua suara uji: Ogg Opus mono 48 kHz, tanpa celah cap waktu, paling lama 9,9 detik, paling besar 33 KB | Lolos (pemeriksa halaman Ogg dengan logika validator resmi) |
| Pembaca file milik aplikasi memberi angka yang sama dengan alat di atas | 6 dari 6 uji otomatis lolos |
| Penyedia data, pemeriksa file, dan layar dijalankan di Android tiruan (Robolectric, Android 15) | 9 dari 9 uji otomatis lolos: kolom sama dengan contoh resmi, file yang disajikan sama persis dengan aslinya, file yang tidak terdaftar ditolak, permintaan ke WhatsApp berisi data yang benar, jawaban WhatsApp ditampilkan apa adanya |
| Aplikasi dijalankan di emulator Android | **Tidak berhasil.** Emulator di Mac ini tidak selesai menyala (dua kali percobaan), jadi aplikasi belum pernah dibuka di Android sungguhan. Tampilan pratinjau bergerak dan pemutar suara di dalam aplikasi uji belum terlihat berjalan |

Di uji otomatis, jawaban WhatsApp adalah jawaban karangan untuk memeriksa bahwa aplikasi menampilkannya dengan jujur. WhatsApp sendiri tidak ikut serta.

Ini semua pemeriksaan di sisi kita. **Tidak satu pun membuktikan WhatsApp menerima pack.**

### 4.5 Uji dengan aplikasi yang dirilis

Inilah uji yang menentukan. Butuh ponsel Android 8 atau lebih baru dengan WhatsApp 2.26.48.10 atau lebih baru.

1. Unduh APK terbaru (`sound-sticker-maker-1.1.2.apk`) dari halaman [Releases](https://github.com/ezraanugrah/-Sound-Sticker-Maker-/releases/latest) dan pasang. Android akan meminta izin memasang dari sumber ini. Stiker yang dibuat di website tidak ikut pindah ke aplikasi: buat di aplikasinya.
2. Buka **Sound Sticker Maker**. Buat tiga stiker: pilih video, pilih suara, ketuk **Buat stiker**, lalu **Simpan Stiker**. Klip 30 detik langsung menjadi tiga stiker. Pakai video yang suara aslinya mudah dikenali, dan suara pilihan yang jelas berbeda.
3. Buka **Stikerku**, ketuk **Ekspor ke WhatsApp**, lalu setujui di layar WhatsApp.
4. Jalankan enam bukti di 4.1 dan catat di formulir 4.3.
5. Bila WhatsApp menolak, aplikasi menampilkan alasan dari WhatsApp apa adanya. Salin teks itu ke catatan, bersama isi **Yang sudah dibaca WhatsApp** di bawah tombol ekspor.

Hasil pertama ada di 4.3: pada 17 Des 2026, dengan APK 1.1.5 di ponsel pemilik proyek, stiker masuk ke WhatsApp dan suaranya berbunyi.

## 5. Yang belum diuji pada Phase 1

Bagian ini mencatat keadaan di akhir Phase 1 dan dibiarkan sebagai riwayat. Keadaan sekarang ada di bagian 6 dan 7.

- WhatsApp menerima file buatan kita (Phase 1b). **Masih terbuka.**
- Kecepatan dan memori di ponsel. **Masih terbuka.**
- Video dengan gerakan cepat seperti video TikTok. **Masih terbuka.**
- Membaca video langsung di browser. **Sudah diuji, lihat 6.2.**
- Browser selain Chromium. **Masih terbuka.**

## 6. Hasil pengujian aplikasi versi 1.0.0 (16 Des 2026)

Semua dijalankan di MacBook Pro Intel (macOS), 16 Desember 2026.

### 6.1 Uji unit web

`npm run check` — 11 uji pada versi 1.0.0 (14 sejak 1.0.1, lihat 6.5), semua lolos. Uji memakai file nyata buatan ffmpeg (stiker dan suara aplikasi uji Phase 1b), bukan data karangan.

| Yang diuji | Hasil |
|---|---|
| Pembaca Animated WebP memberi angka yang sama dengan `webpmux` | Lolos |
| Perangkai Animated WebP: file hasil terbaca ulang persis, ukuran dan urutan bagian benar | Lolos |
| File rusak, terpotong, atau jenis lain ditolak | Lolos |
| Pembaca Ogg Opus memberi durasi yang sama dengan pemeriksa resmi | Lolos |
| Checksum halaman Ogg sama dengan yang ditulis ffmpeg | Lolos |
| Penulis Ogg Opus: tanpa celah cap waktu, durasi tepat sesuai permintaan, potongan akhir kurang dari satu paket | Lolos |
| Pemeriksa aturan menolak animasi terlalu panjang, frame terlalu cepat, ukuran salah | Lolos |
| Perbandingan versi WhatsApp | Lolos |
| Rencana frame tidak pernah melampaui batas WhatsApp untuk semua pilihan | Lolos |

### 6.2 Uji editor di browser

Website hasil build produksi (folder `out/`, dengan aturan keamanan isinya) dibuka di Chromium pada ukuran layar ponsel 375 × 812 dan desktop 1280 × 800. File hasil diserahkan ke server uji lokal (`tools/preview_server.py`) lalu **diperiksa di luar browser** dengan `webpinfo`, `webpmux`, `dwebp`, `ffmpeg`, dan pemeriksa halaman Ogg.

File masukan:

| File | Isi |
|---|---|
| Video uji | 1280 × 720, 30 fps, 12 detik, dengan penunjuk waktu tertulis di gambar dan nada 440 Hz sebagai "suara asli" |
| Video elang | Potongan 5 detik dari video 4K (3840 × 2160, 60 fps, H.264) milik pemilik proyek |
| `voice.mp3` | Ucapan 10,7 detik |
| `quiet.wav` | Ucapan yang sama, sangat pelan (puncak −28 dB), mono 22 kHz |

Hasil:

| Uji | Hasil |
|---|---|
| Video uji, klip mulai 2,0 dtk sepanjang 3,0 dtk; suara mulai 1,0 dtk sepanjang 3,0 dtk dengan jeda awal 0,5 dtk | Stiker 512 × 512, 45 frame × 67 ms, 469 KB. `webpinfo` tanpa galat. Suara 3,500 dtk, 17 KB, mono 48 kHz, tanpa celah cap waktu |
| Gambar yang diambil tepat waktunya | Frame 1, 2, 3, 12, 23, 44, 45 menunjukkan 2,000 / 2,067 / 2,133 / 2,733 / 3,467 / 4,867 / 4,933 dtk, sama dengan hitungan. Frame 34 terlambat satu gambar sumber (33 ms) |
| Suara asli video tidak ikut | Jalur suara hanya membaca file audio yang dipilih. Korelasi bentuk gelombang suara stiker dengan bagian `voice.mp3` yang dipilih: 0,96 |
| Jeda awal benar-benar senyap | 0,00 sampai 0,45 dtk: −91 dB |
| Suara pelan dikeraskan | `quiet.wav`: puncak −28,4 dB menjadi −10,4 dB (penguatan dibatasi 8 kali) |
| Klip 9,9 dtk, pilihan Auto (8 fps) | 79 frame, 463 KB, lolos; aplikasi memberi tahu bahwa gambar dikompres berat |
| Klip 9,9 dtk dipaksa 15 fps pada video uji yang sangat ramai | Ditolak dengan pesan agar klip dipendekkan. Tidak ada file di atas batas yang dihasilkan |
| Video elang 4K, 5 dtk, 12 fps | 60 frame, 459 KB, gambar tajam. Waktu membuat: **9 detik** (sebelum perbaikan pembaca video: 47 detik) |
| File video kosong (0 byte) | Ditolak dengan pesan yang jelas |
| Simpan, muat ulang halaman | Tiga stiker dan pack-nya tetap ada |
| Ganti nama pack, pack baru, hapus stiker, hapus pack | Berfungsi; hapus butuh dua ketukan |
| Tombol Export di website | Tidak ada. Diganti penjelasan dan tautan ke aplikasi Android |
| Lalu lintas jaringan selama dipakai | Hanya ke alamat halaman itu sendiri dan alamat `blob:` di dalam browser |
| Lebar halaman pada layar 375 px | Tidak melebar ke samping |

Yang **tidak** diuji di browser: Firefox, Safari, ponsel nyata, dan video dengan gerakan sangat cepat.

### 6.3 Uji unit Android

`./gradlew testDebugUnitTest` — 43 uji, semua lolos. Dijalankan dengan Robolectric (Android tiruan di komputer), memakai file stiker dan suara nyata.

| Kelompok | Jumlah | Yang dibuktikan |
|---|---|---|
| Alur pack | 16 | File baru tidak terlihat WhatsApp sebelum lolos pemeriksaan. Daftar pack dan stiker memakai nama kolom resmi, termasuk kolom suara (kosong untuk stiker tanpa suara). Isi file yang diserahkan sama persis dengan yang diterima. Nama file akal-akalan dan file di luar pack ditolak. Tidak ada yang bisa ditulis lewat pintu ini. Pack yang melanggar batas ditolak dan versi lamanya tetap utuh. Penggantian pack yang terputus dipulihkan saat aplikasi dibuka lagi |
| Plugin ekspor | 9 | Setiap perintah dari editor dijawab sesuai kontrak. Data file yang rusak ditolak. Jawaban WhatsApp diteruskan apa adanya |
| Pemeriksa file | 7 | Pembaca Animated WebP, PNG, dan Ogg Opus di sisi Android memberi angka yang benar dan menolak file jenis lain |
| WhatsApp | 5 | Perbandingan versi. Permintaan tambah pack memakai nama resmi. Hanya jawaban "berhasil" dari WhatsApp yang dianggap berhasil |
| Manifest | 3 | Aplikasi tidak meminta izin jaringan. Pintu stiker hanya terbuka bagi pemegang izin baca milik WhatsApp. Cadangan otomatis dimatikan |
| Unduhan | 3 | File masuk ke `Download/Sound Sticker Maker`. Di bawah Android 10 aplikasi menjelaskan mengapa tidak bisa |

**Jawaban WhatsApp di uji-uji ini adalah karangan.** Uji ini membuktikan logika aplikasi sendiri, bukan perilaku WhatsApp.

### 6.4 Uji aplikasi Android di emulator

Emulator Android 14 (API 34, Google APIs, x86_64, layar 1080 × 2340) dengan WebView 113. **WhatsApp tidak terpasang di emulator**, karena butuh akun dan nomor telepon sungguhan. Emulator ini berjalan tanpa percepatan grafis, jadi angka waktunya tidak mewakili ponsel.

**a. APK rilis yang ditandatangani (yang diunggah ke halaman Releases), dijalankan dengan ketukan sungguhan lewat `adb`:**

| Uji | Hasil |
|---|---|
| Tanda tangan APK | Sah (skema v2), sidik jari sama dengan yang dicatat di [RELEASE.md](RELEASE.md) |
| Izin yang diminta | Tidak ada izin internet, penyimpanan, kamera, atau mikrofon. Satu-satunya entri adalah izin internal bawaan pustaka Android |
| Aplikasi terbuka tanpa izin internet | Ya. Halaman dimuat dari dalam APK. Catatan sistem menunjukkan Android menolak percobaan WebView membuka sambungan jaringan |
| Memilih video lewat pemilih foto Android | Terbuka tanpa dialog izin. Video tampil di kotak pratinjau |
| Memilih suara lewat pemilih file Android | `voice.mp3` terbuka, bentuk gelombang tampil |
| Create sticker (klip 5,0 dtk, suara 5,0 dtk) | 512 × 512, 60 frame, 466 KB, suara 31 KB, "Passes WhatsApp's rules". Waktu di emulator: 51 detik |
| Save Sticker, lalu My Stickers | Stiker tampil di pack; penghitung menunjukkan 1 dari 3 |
| Unduh dari kartu stiker | Dua file muncul di `Download/Sound Sticker Maker`. Diperiksa di luar emulator: `webpinfo` tanpa galat (60 frame, 512 × 512), suara 5,000 dtk tanpa celah cap waktu, terbaca oleh ffmpeg |
| Tutup paksa lalu buka lagi | Stiker dan pack tetap ada |
| Panel Export | Menulis "WhatsApp is not installed on this phone." Tidak ada tombol ekspor yang bisa diketuk |

**b. Build debug, dikendalikan lewat alat pengembang WebView** (file diberikan langsung ke halaman):

| Uji | Hasil |
|---|---|
| Tiga stiker dibuat dan disimpan | 45 frame / 3,0 dtk / 450 KB dengan suara 3,0 dtk; 30 frame / 2,0 dtk / 411 KB dengan suara 3,5 dtk (jeda awal 0,5 dtk); 22 frame / 1,5 dtk / 441 KB tanpa suara. Semua lolos pemeriksa aturan |
| Editor menyerahkan pack ke sisi Android (panggilan plugin yang sama dengan tombol Export) | Enam file diterima. Pack berisi dua stiker ditolak dengan kalimat "The pack has 2 stickers; WhatsApp needs 3 to 30."; pack berisi tiga stiker diterima |
| Nama file `../x.webp` | Ditolak: "The file name is not valid." |
| Meminta WhatsApp menambah pack | Jawaban `unavailable`, karena WhatsApp memang tidak terpasang |
| Membaca pintu stiker sebagai aplikasi lain tanpa izin WhatsApp | Ditolak sistem: `Permission Denial` |
| Membaca pintu stiker sebagai root (meniru apa yang akan dibaca WhatsApp) | Satu pack dengan nama, penerbit, ikon, versi, dan tanda "stiker bergerak". Tiga stiker; dua dengan nama file suara, satu kosong. Ikon terbaca 9.717 byte, sama dengan yang disimpan. `pack.json` tidak diserahkan |
| File tersimpan di ponsel dibanding file di editor | Ukuran keenam file sama persis |

**c. Masalah yang ditemukan di emulator dan sudah diperbaiki:**

| Masalah | Perbaikan |
|---|---|
| Aplikasi dihentikan sistem beberapa detik setelah dibuka, karena pustaka Android meminta huruf emoji ke layanan Google saat mulai | Permintaan itu dimatikan. Aplikasi tidak lagi menghubungi aplikasi lain saat dibuka |
| Kotak pratinjau menampilkan gambar "play" abu-abu bawaan Android, bukan gambar videonya | Pratinjau kini melompat ke awal klip begitu video dikenali, dan gambar bawaan itu dibuat tak terlihat |
| Isi halaman terlihat menembus bagian judul saat digulir | Bagian judul dibuat tidak tembus pandang |
| Unduh dari kartu stiker tidak memberi tahu apa-apa | Kartu menulis "Saved to Downloads / Sound Sticker Maker." |
| Pindah tab membawa posisi gulir tab sebelumnya | Setiap tab dibuka dari atas |

**d. Terlihat satu kali, tidak terulang:** pada percobaan pertama dengan APK rilis, video yang dipilih tertahan di "Opening video…" lebih dari 30 detik. Pada percobaan berikutnya dengan video yang sama, terbuka dalam 4 detik. Penyebabnya tidak diketahui. Yang sudah dilakukan: membuka video kini berhenti menunggu setelah 30 detik dan menampilkan pesan, sehingga editor tidak lagi bisa macet di sana.

### 6.5 Batas ukuran file video 50 MB (versi 1.0.1)

Batas diminta pemilik proyek pada 16 Desember 2026. Satu megabyte dihitung 1024 × 1024 byte, jadi batasnya 52.428.800 byte.

| Uji | Hasil |
|---|---|
| Uji unit (3 uji baru, total web menjadi 14) | Tepat 50 MB diterima; lebih satu byte ditolak dan ditulis "50.1 MB", bukan "50.0 MB" |
| Browser: video 52,5 MB | Ditolak seketika: "That video is 52.5 MB. The limit is 50 MB: choose a shorter video, or trim it first." |
| Browser: video 45,3 MB (1920 × 1080) | Dibuka. Stiker 2 detik dibuat: 30 frame, 411 KB, lolos |
| Browser: mengganti video yang sudah terbuka dengan video 52,5 MB | Pesan yang sama tampil; video sebelumnya tetap terbuka |
| Android, APK 1.0.1 dipasang di atas 1.0.0 | Berhasil. Stiker yang disimpan di 1.0.0 tetap ada |
| Android: video 52,5 MB lewat pemilih foto | Ditolak dengan pesan yang sama |
| Android: video 43,4 MB (1920 × 1080, 21 detik, gaya rekaman ponsel) lewat pemilih foto | Dibuka dalam 4 detik, gambarnya tampil. Stiker 5 detik dibuat: 60 frame, 445 KB, lolos. Waktu di emulator: 100 detik |

**Terlihat di emulator, tidak diselidiki lebih jauh:** satu file uji 45,3 MB yang dibuat dengan laju bit tetap (bentuk yang tidak lazim untuk rekaman ponsel) diterima dan terbuka, tetapi kotak pratinjaunya hitam, juga saat diputar. File yang sama tampil normal di browser komputer. Dugaan saya pemutar video emulator tidak sanggup membaca bentuk file itu; ini belum dibuktikan. Bila hal serupa terjadi di ponsel nyata, stiker yang dihasilkan akan ikut hitam tanpa peringatan.

### 6.6 Versi 1.1.0: video ponsel, klip 30 detik, Bahasa Indonesia (16 Des 2026)

Diminta pemilik proyek: stiker bergerak dari video joget TikTok yang sudah disimpan, dengan suara pilihan, sekitar 30 detik; lalu Bahasa Indonesia saja dan layar yang sederhana.

Semua uji browser di bawah memakai Chromium 156 di komputer, dengan hasil build (`out/`), bukan mode pengembangan. File uji dibuat dengan ffmpeg dalam bentuk yang lazim dari ponsel. **Bukan video yang benar-benar diunduh dari TikTok.**

**a. Video ponsel dan gaya TikTok** (kode 1.0.1, sebelum ada perubahan):

| Video | Hasil |
|---|---|
| Gaya TikTok: 720 × 1280 potret, H.264, 34 detik, 13,6 MB | Terbuka. Klip 5 dtk: 60 gambar, 465 KB, lolos. Klip 9,9 dtk mulai detik 12: 79 gambar, 448 KB, suara 9,9 dtk 60 KB, lolos |
| H.264 potret dengan tanda rotasi | Terbuka, arah gambar benar. Stiker 3 dtk: 45 gambar, lolos |
| HEVC potret dengan tanda rotasi | Sama |
| HEVC HDR10 10-bit | Sama |
| `.mov` gaya iPhone | Sama |
| Laju gambar berubah-ubah | Sama |
| VP9 WebM | Sama |
| Gerak cepat 60 fps | Sama |
| 6 menit, 41,5 MB | Terbuka dalam 1 detik. Klip 5 dtk mulai menit ke-5: 60 gambar, 436 KB, lolos |

Tujuh stiker 3 detik itu berukuran 436 sampai 459 KB. Arah gambar dibandingkan dengan pemutar biasa pada lembar kontak. Tidak ada cacat yang ditemukan, jadi tidak ada kode yang diubah untuk bagian ini.

**b. Klip 30 detik menjadi 3 stiker** (layar 375 × 812):

| Uji | Hasil |
|---|---|
| Uji unit web | 29 uji lolos (15 di antaranya baru: pembagian klip, potongan suara per stiker, panjang suara yang mengikuti klip, dan kalimat Indonesia) |
| Klip 29,7 dtk mulai detik 2,0 + suara 40 dtk | Tombol "Buat 3 stiker". Tiga stiker, masing-masing 512 × 512, 79 gambar, 9.875 ms, 447 sampai 463 KB, suara 9,9 dtk 60 KB, "Lolos aturan WhatsApp". Waktu membuat: 23 detik |
| Titik sambung | Stiker 2 dan 3 mulai tepat di detik 11,9 dan 21,8 video (dicocokkan gambar per gambar dengan videonya) |
| Panjang klip 19,8 dtk / 20 dtk / 6 dtk | 2 stiker × 9,9 dtk / 3 stiker × 6,7 dtk / 1 stiker |
| Panjang suara mengikuti klip | Mengikuti sampai pengguna memilih panjang sendiri; menggeser bagian suara tidak menghentikannya. Setelah dipilih 4 dtk, tetap 4 dtk walau klip diubah |
| Suara 12 dtk pada klip 29,7 dtk | Stiker 1 bersuara 9,9 dtk, stiker 2 bersuara 2,1 dtk, stiker 3 senyap |
| File video sebagai suara | Diterima; suara 5,0 dtk berisi nada dari video itu |
| Simpan 3 stiker | "Tersimpan … (6 stiker)", tab menjadi "Stikerku (6)" |
| Satu stiker 9 dtk + suara 4 dtk | 72 gambar, 473 KB, suara 4,0 dtk 25 KB, lolos |
| Lebar halaman | Tidak melebihi 375 px di layar Buat maupun Stikerku |

Dijalankan pada build terakhir (Bahasa Indonesia saja, layar sederhana): uji unit, klip 29,7 dtk menjadi 3 stiker, panjang klip 19,8 dtk dan 6 dtk, panjang suara mengikuti klip, simpan, satu stiker, dan lebar halaman. Dijalankan pada build sebelumnya, yang masih berisi pilihan bahasa, dan **belum diulang** pada build terakhir: titik sambung, panjang klip 20 dtk, suara 12 dtk, dan file video sebagai suara. Logika yang diujinya tidak diubah sesudahnya.

**c. File hasil diperiksa di luar aplikasi.** `tools/check_whatsapp_files.py` menerapkan angka dari `StickerPackValidator.java` dan README Android milik WhatsApp (dibaca ulang 16 Des 2026; tidak berubah sejak 14 Des):

| File | Hasil |
|---|---|
| 3 stiker dari klip 29,7 dtk | Lolos: 512 × 512, 79 gambar, tiap gambar 125 ms, 9.875 ms, 457.332 sampai 473.624 byte. `webpinfo` tanpa galat |
| 3 suaranya | Lolos: Ogg Opus mono, 9.900 ms, sekitar 61.000 byte, tanpa celah cap waktu |
| File yang sengaja dibuat salah | Ditolak semuanya: stiker 480 × 480, stiker 11 detik 1,8 MB, suara 12 detik, suara dengan celah cap waktu |

Pemeriksa ini bukan WhatsApp. Yang terbukti: file memenuhi aturan yang diterbitkan WhatsApp. Yang tidak terbukti: WhatsApp di ponsel menerimanya.

**d. Android:**

| Uji | Hasil |
|---|---|
| Uji unit Android | 43 uji lolos, dengan pesan berbahasa Indonesia |
| APK rilis 1.1.0 dibangun dan dipasang di emulator Android 14 di atas 1.0.1 | Terpasang dan terbuka; stiker yang disimpan di 1.0.1 masih ada (dilihat pada build pertama 1.1.0). Build terakhir terpasang di atasnya, tetapi layarnya tidak sempat diperiksa |
| Alur 30 detik di dalam aplikasi Android | **Tidak dijalankan.** Pemilik proyek meminta uji emulator dihentikan dan memilih menguji sendiri di ponselnya |

### 6.7 Versi 1.1.1: video yang ditolak di ponsel, dan batas 30 detik (16 Des 2026)

Pemilik proyek melaporkan dari ponselnya: video MP4 ditolak dengan pesan "Coba file MP4 (H.264) atau WebM". **Kejadian itu tidak bisa saya ulang**: tidak ada ponsel yang tersambung, dan file serta ponselnya tidak saya lihat. Yang diuji di bawah ini adalah perubahannya, di Chromium 156 di komputer dengan hasil build, layar 375 × 812. Apakah laporan itu teratasi baru diketahui setelah dicoba lagi di ponsel yang sama.

**a. Video yang harus terbuka:**

| File | Hasil |
|---|---|
| MP4 H.264 potret, daftar isi di akhir file | Terbuka dalam 0,13 detik |
| MP4 H.264 yang sama, tanpa keterangan jenis dari sistem | Terbuka |
| Gaya TikTok 720 × 1280, 34 detik | Terbuka |
| MP4 HEVC, MP4 HEVC HDR10, `.mov` gaya iPhone, laju gambar berubah-ubah, WebM VP9 | Terbuka semua |
| MKV berisi H.264 | Terbuka (Chromium memutarnya) |

Pemeriksaan "satu gambar benar-benar bisa diambil" tidak menambah waktu yang terasa: semua terbuka dalam 0,12 sampai 0,16 detik.

**b. File yang harus ditolak, dan pesannya:**

| File | Pesan |
|---|---|
| MP4 berisi MPEG-4 lama | "Video itu MP4 (MPEG-4 lama), jenis yang tidak bisa diputar di browser. Simpan ulang videonya sebagai MP4 biasa (H.264), lalu pilih lagi." |
| AVI, FLV, MPEG-TS (yang terakhir bernama `.mp4`) | "Video itu berformat AVI, yang tidak bisa dibuka di browser. Ubah dulu ke MP4, lalu pilih lagi." (nama format sesuai filenya) |
| MP4 yang terpotong | "File MP4 itu tidak lengkap, sepertinya unduhannya terputus. Simpan atau unduh ulang videonya, lalu pilih lagi." |
| Tulisan biasa bernama `.mp4` | "File itu tidak dikenali sebagai video. Pilih file video, misalnya MP4." |
| MP4 dan MP3 yang hanya berisi suara | "File itu tidak berisi gambar. Pilih file video." |

Sesudah semua penolakan itu, video yang baik tetap terbuka.

**c. Keadaan gagal yang ditiru.** Dua keadaan di ponsel tidak bisa dibuat di komputer, jadi ditiru dengan membuat alamat file di halaman tidak bisa dipakai. Ini uji atas alur kodenya, **bukan bukti perilaku ponsel**:

| Keadaan yang ditiru | Hasil |
|---|---|
| Alamat pertama gagal, salinan di memori bisa | Video terbuka pada percobaan kedua |
| Semua alamat gagal | "Video itu MP4 (H.264), jenis yang seharusnya bisa dibuka, tetapi perangkat ini gagal memutarnya. Tutup aplikasi lain yang sedang memutar video, lalu coba lagi. (Rincian: sumber ditolak: MEDIA_ELEMENT_ERROR: Format error)" |

Rincian di dalam kurung adalah alasan dari browser itu sendiri. Bila video masih ditolak di ponsel, kalimat itulah yang perlu disalin.

**d. Batas 30 detik:**

| Uji | Hasil |
|---|---|
| Uji unit web | 37 uji lolos (8 baru: pengenal jenis file, rencana 30 detik, lama tampil gambar) |
| Penggeser panjang klip | Sampai 30,0 dtk. Keterangan: "Lebih dari 10 detik otomatis dibagi jadi beberapa stiker. Paling panjang 30,0 dtk." |
| Klip 30 dtk mulai detik 2,0 + suara 40 dtk | Suara ikut menjadi 30 dtk. "Buat 3 stiker": tiga stiker, masing-masing 80 gambar, 9.920 ms, 451 sampai 467 KB, suara 9.980 ms 61 KB, "Lolos aturan WhatsApp". Waktu membuat: 24 detik |
| Klip 10 dtk + suara | Satu stiker: 80 gambar, 9.920 ms, 467 KB, suara 9.980 ms |
| Ketiga stiker dan suaranya diperiksa `tools/check_whatsapp_files.py` dan `webpinfo` | Lolos semua |
| Pratinjau saat stiker dibuat | Videonya dilepas dan gambar diam tampil; sesudah selesai pratinjau kembali di awal klip |
| Lebar halaman | Tidak melebihi 375 px |

### 6.8 Versi 1.1.2: gambar diambil dari pratinjau (16 Des 2026)

Pemilik proyek mengirim tangkapan layar dari ponselnya (pukul 16.40, versi 1.1.0, tepat sebelum 1.1.1 tayang): video dan suara sudah terpilih, tombol "Buat 3 stiker" ditekan, lalu muncul "Stiker 1 dari 3: Video itu tidak bisa diputar di perangkat ini. Coba file MP4 (H.264) atau WebM."

Yang bisa dibaca dari tangkapan layar itu: videonya **terbuka** (pratinjau dan pengaturannya ada), dan yang gagal adalah langkah mengambil gambar. Di versi itu langkah tersebut membuka video yang sama sekali lagi di pemutar kedua yang tidak terlihat, dan pemutar kedua itulah yang ditolak ponsel. **Mengapa ponsel menolaknya tidak diketahui**; dua sebab yang masuk akal adalah ponsel yang tidak mau memutar video yang sama dua kali sekaligus, dan file yang tidak bisa dibaca ulang dari penyimpanan. Versi 1.1.2 menghilangkan keduanya dari jalur: gambar diambil dari pemutar pratinjau itu sendiri, dan aplikasi bekerja dari salinan file yang dibuatnya saat video dipilih.

Semua uji di bawah ini di Chromium 156 di komputer dengan hasil build, layar 375 × 812. **Tidak ada yang diuji di ponsel.**

| Uji | Hasil |
|---|---|
| Uji unit web, pemeriksaan tipe | 37 uji lolos, tanpa galat |
| Uji unit Android | 43 uji lolos (kode Kotlin tidak berubah) |
| Video dipilih | Dibuka dari salinan (bukan dari file aslinya); hanya ada satu pemutar video di halaman |
| Klip 30 dtk + suara 40 dtk | 3 stiker, masing-masing 80 gambar, 9.920 ms, 455 sampai 467 KB, suara 10,0 dtk 61 KB, "Lolos aturan WhatsApp", 24 detik. Semua gambar diambil sambil video berjalan |
| Ketepatan gambar: 15 gambar dari ketiga stiker dibandingkan dengan video pada detik yang sama dan detik di sekitarnya | 13 dari 15 paling cocok dengan detik yang tepat; 2 sisanya dengan gambar tetangganya (selisih 1/8 detik) |
| Pratinjau tergulir keluar layar saat tombol ditekan (keadaan biasa di ponsel) | 3 stiker, 80 gambar masing-masing, 24 detik; 15 dari 15 gambar tepat |
| Pindah ke tab Stikerku saat stiker sedang dibuat | Pekerjaan selesai, 3 stiker lolos; 21 dari 21 gambar tepat dalam satu gambar. Editor tidak terlihat dan tidak bisa disentuh di tab lain |
| Batal di tengah jalan | Tidak ada pesan galat; pratinjau kembali ke awal klip dan bisa diputar lagi |
| Tiga file hasil diperiksa `tools/check_whatsapp_files.py` | Lolos semua |
| Sebelas video yang wajar (H.264, HEVC, HDR10, `.mov`, WebM, MKV, 60 fps, mendatar) | Terbuka semua, 0,1 sampai 0,2 detik |
| Tujuh file bermasalah (MPEG-4 lama, AVI, FLV, MPEG-TS, terpotong, bukan video, hanya suara) | Ditolak dengan pesan yang sama seperti di 6.7 |
| Lebar halaman | Tidak melebihi 375 px |

**Keadaan ponsel yang ditiru.** Ini uji atas alur kodenya, **bukan bukti perilaku ponsel**:

| Keadaan yang ditiru | Hasil |
|---|---|
| Perangkat yang hanya mengizinkan satu video terbuka pada satu waktu (pemutar kedua mana pun ditolak) | 3 stiker jadi; tidak ada satu pun pemutar yang ditolak, karena pemutar kedua memang tidak pernah diminta |
| Pemutar rusak di tengah stiker kedua, lalu bisa dibuka lagi | Video dibuka ulang sekali, pekerjaan berlanjut, 3 stiker lolos |
| Pratinjau gagal diputar | Pesan langsung tampil di bawah pratinjau, dengan alasan dari browser: "Video itu MP4 (H.264), jenis yang seharusnya bisa dibuka, tetapi perangkat ini gagal memutarnya. … (Rincian: …)". Menekan "Buat stiker" memberi pesan yang sama dalam 1 detik. Begitu video bisa diputar lagi, pesan hilang dan stiker bisa dibuat |

Yang tidak diuji: suara hasil (kodenya tidak berubah sejak 6.7), aplikasi Android, Firefox, Safari.

### 6.9 APK 1.1.2 (17 Des 2026)

**Laporan pemilik proyek dari ponselnya** (website 1.1.2, dipasang dari Vercel sebagai aplikasi web): stiker berhasil dibuat dan ada suaranya, tetapi "hanya tersimpan di Sound Sticker Maker", tidak bisa dibagikan ke WhatsApp, dan bila dibagikan "malahan kosong yang terkirim". Jadi perbaikan 1.1.2 berhasil di ponsel itu untuk **membuat** stiker. Yang gagal adalah memasukkannya ke WhatsApp, dan itu memang tidak bisa dari website (TECHNICAL_FEASIBILITY.md bagian 4: file `.webp` yang dibagikan lewat menu Bagikan tiba sebagai gambar biasa dan tanpa suara). Bagaimana persisnya file itu dibagikan tidak diketahui.

Karena itu APK 1.1.2 dibuat dari kode yang sama dan diuji di emulator Android 14 (API 34, `google_apis`, WebView bawaan image itu). Emulator memakai grafis dan pengode perangkat lunak, jadi waktunya tidak mewakili ponsel.

| Uji | Hasil |
|---|---|
| Uji unit web, pemeriksaan tipe, build | 37 uji lolos, tanpa galat |
| Uji unit Android | 43 uji lolos |
| Tanda tangan APK | Sertifikat SHA-256 `6c9658…9d2e`, sama dengan 1.0.0 dan 1.0.1 |
| Izin | Tidak ada izin (hanya izin internal buatan AndroidX); tanpa internet |
| Isi APK | Nama file bagian situs di `assets/public/index.html` sama dengan `out/index.html` |
| Dipasang di atas 1.0.1 | Berhasil, `versionName 1.1.2`, `versionCode 5` |
| Layar pertama | Berbahasa Indonesia, layar sederhana |
| Video 8 dtk (1080 × 1920 H.264, diputar 90°) lewat pemilih file, suara dari file video yang sama | Stiker 5 dtk bersuara 5 dtk jadi dalam 100 detik, "Lolos aturan WhatsApp" |
| Simpan Stiker, lalu buka Stikerku | Tersimpan di paket "Stiker Suaraku"; paket menulis "WhatsApp butuh paling sedikit 3 stiker dalam satu paket. Tambah 2 lagi." Panel **Ekspor ke WhatsApp** tampil dan menulis "WhatsApp tidak terpasang di ponsel ini." (emulator tidak punya WhatsApp) |
| Video 34 dtk (720 × 1280 H.264 dengan suara, buatan ffmpeg) lewat pemilih file, suara dari file yang sama, panjang 30 dtk | Layar menulis "Jadi 3 stiker berurutan, masing-masing 10,0 dtk". **3 stiker jadi** dalam sekitar 7,5 menit (emulator), semuanya "Lolos aturan WhatsApp": 512 × 512, 80 gambar, 9,9 dtk, 439, 445, dan 449 KB; suara masing-masing 10,0 dtk, 61 KB. Gambar diambil dari pratinjau walaupun pratinjau tergulir keluar layar |
| Simpan 3 stiker, lalu buka Stikerku | Paket "Stiker Suaraku" berisi 4 stiker; peringatan "butuh paling sedikit 3 stiker" hilang. Panel **Ekspor ke WhatsApp** tampil |

Yang tidak bisa diuji di sini: apa pun yang melibatkan WhatsApp (tidak ada di emulator), suara yang terdengar (emulator tanpa keluaran suara), dan ponsel sungguhan.

### 6.10 Versi 1.1.3: petunjuk ke aplikasi, menu tekan-lama dimatikan (17 Des 2026)

Tangkapan layar dari ponsel pemilik proyek (pukul 11.26 sampai 11.28, website): stiker ditekan lama, "Bagikan gambar" dari menu browser dipilih, lalu WhatsApp. WhatsApp menerima link situs dengan gambar hitam, tanpa gerak dan tanpa suara.

Diuji di Chromium di komputer dengan hasil build, layar 375 × 812:

| Uji | Hasil |
|---|---|
| Uji unit web, pemeriksaan tipe, build | 37 uji lolos, tanpa galat |
| Stiker dibuat dari video 8 dtk | "Lolos aturan WhatsApp"; di bawah tombol Simpan dan Unduh tampil petunjuk "Untuk kirim ke WhatsApp, pakai aplikasi Android. …" dan tombol **Ambil aplikasi Android** ke `…/releases/latest` |
| Setelah Simpan Stiker | Petunjuk tetap tampil |
| Titik tengah gambar stiker, di hasil dan di Stikerku | Yang tersentuh adalah kotak di sekeliling gambar, bukan gambarnya (`pointer-events: none`), jadi browser tidak punya gambar untuk menu "Bagikan gambar". Peristiwa `contextmenu` pada kotak itu dibatalkan |
| Lebar halaman | Tidak melebihi 375 px |

Petunjuk ini sengaja tidak tampil di aplikasi Android, yang punya tombol Ekspor ke WhatsApp. Belum diuji: menu tekan-lama di Chrome ponsel sungguhan.

### 6.11 Versi 1.1.4: paket berisi 1 atau 2 stiker (17 Des 2026)

Aturan WhatsApp dibaca ulang dari kode resminya (`StickerPackValidator.java` di github.com/WhatsApp/stickers, 17 Des 2026): `STICKER_SIZE_MIN = 3`, `STICKER_SIZE_MAX = 30`, dan tidak ada pemeriksaan stiker kembar. Pemeriksaan aplikasi sendiri di sisi Android (`PackChecks.kt`, 3 sampai 30) sengaja tidak diubah: ia memastikan paket yang sudah digenapkan memang berisi 3.

| Uji | Hasil |
|---|---|
| Uji unit web, pemeriksaan tipe, build | 42 uji lolos (5 uji baru untuk `lib/packfill.ts`: 1 → A A A, 2 → A B A, 3 dan 30 tanpa salinan, paket kosong, nama file lolos aturan nama sisi Android) |
| Uji unit Android | 43 uji lolos |
| Tanda tangan dan izin APK | Sertifikat SHA-256 `6c9658…9d2e`, sama; tanpa izin |
| Emulator Android 14: APK 1.1.4 dipasang di atas 1.1.2, ditambah paket kosong buatan sendiri bernama `com.whatsapp` (versi 2.26.48.78, tanpa kode) hanya supaya tombol ekspor tampil. **Ini bukan WhatsApp** | Paket "Stiker Suaraku" dikurangi menjadi 1 stiker. Panel ekspor menampilkan kalimat tentang salinan dan tombol **Ekspor ke WhatsApp** aktif |
| Ketuk Ekspor ke WhatsApp | Pemeriksaan sisi Android lolos (tidak ada "Paket tidak dikirim"). Lalu "WhatsApp tidak bisa dibuka.", seperti seharusnya untuk paket tiruan tanpa layar |
| Isi penyedia data, dibaca dengan `adb root` dan `content query`, seperti yang akan dibaca WhatsApp | 3 baris: `st_….webp`, `st_…-2.webp`, `st_…-3.webp`, masing-masing dengan suaranya sendiri (`.opus`, `-2.opus`, `-3.opus`). Berkas salinan terbaca lewat penyedia: gambar 471.754 byte (sama dengan aslinya), suara 30.998 byte |

Belum diuji: apakah WhatsApp sungguhan menerima paket dengan salinan dan bagaimana ia menampilkannya (bisa jadi tiga stiker yang sama terlihat di panel stikernya).

### 6.12 Versi 1.1.5: 1 stiker dipercepat, batas 25 detik, suara 50 MB (17 Des 2026)

Video uji: 26 detik buatan ffmpeg (720 × 1280, 9 detik merah, 8 detik hijau, 9 detik biru, suara 440 Hz), dan 6 detik (`testsrc2` dengan suara).

| Uji | Hasil |
|---|---|
| Uji unit web, pemeriksaan tipe, build | 45 uji lolos. Baru: `tests/speed.test.ts` (25 dtk menjadi 80 gambar × 124 ms, pemutaran 2,52×; untuk setiap panjang 10,1 sampai 25 dtk dan setiap kehalusan, total di bawah 9.960 ms, tiap gambar ≥ 8 ms, gambar terakhir diambil di dalam klip), batas 25 dtk di `tests/series.test.ts`, batas file suara 50 MB di `tests/formats.test.ts` |
| Uji unit Android | 43 uji lolos |
| Tanda tangan dan izin APK | Sertifikat SHA-256 `6c9658…9d2e`, sama; tanpa izin internet; versionCode 8, versionName 1.1.5 |
| Browser 375 × 812: video 26 dtk, geser panjang ke 26 | Penggeser berhenti di 25,0 dtk. Muncul pilihan **3 stiker berurutan** (terpilih) dan **1 stiker dipercepat**. Lebar halaman tetap 375 |
| Pilih **1 stiker dipercepat**, panjang 25 dtk | Kalimat "25,0 dtk video diputar 2,5× lebih cepat …". Ringkasan "1 stiker · 25,0 dtk dipercepat 2,5× · suara 10,0 dtk". Pratinjau berputar dengan `playbackRate` 2,52; kembali ke 1 saat memilih stiker berurutan |
| Buat stiker dipercepat | 1 stiker, "Lolos aturan WhatsApp": 512 × 512, 80 gambar × 124 ms (9,9 dtk), 45 KB; suara 10,0 dtk 61 KB. Warna gambar ke-0, 16, 27 merah; 32, 40, 52 hijau; 56, 79 biru: seluruh 25 detik masuk ke satu stiker, sesuai urutan |
| Suara 26 dtk | Stiker berurutan: potongan suara paling panjang 25 dtk ("3 stiker × 8,3 dtk · suara 25,0 dtk"). Stiker dipercepat: paling panjang 10 dtk |
| Buat 3 stiker dari klip 25 dtk dengan suara 25 dtk | 3 stiker, semuanya "Lolos aturan WhatsApp" |
| Video 6 dtk | Panjang paling banyak 6 dtk, pilihan dipercepat tidak muncul. 1 stiker 5,0 dtk, 60 gambar, 417 KB, suara 5,0 dtk 31 KB, lolos |
| File suara 50,2 MB | Ditolak: "File suara itu 50,2 MB. Batasnya 50 MB: pilih file yang lebih kecil, atau potong dulu." |
| Emulator Android 14, APK 1.1.5 di atas 1.1.4: video 26 dtk, panjang 25,9 dtk (bangunan pertama, sebelum batas 25), **1 stiker dipercepat**, suara dari file yang sama | Selesai dalam 159 detik: "Lolos aturan WhatsApp", 512 × 512, 80 gambar, 9,9 dtk, 45 KB; suara 10,0 dtk, 61 KB |
| Emulator, APK 1.1.5 akhir: video 26 dtk, geser panjang sampai ujung | Berhenti di 25,0 dtk, "Jadi 3 stiker berurutan, masing-masing 8,3 dtk". Tulisan di langkah Suara: "Paling besar 50 MB" |

Belum diuji: stiker dipercepat dari video ponsel sungguhan, dan di WhatsApp sungguhan.

### 6.13 Versi 1.2.0: langkah ke samping, suara asli video, kategori, ekspor selalu bisa (18 Des 2026)

Permintaan pemilik proyek pada 18 Des 2026, dengan kata-katanya: tata letak "jangan ke bawah gitu ke samping gitu bagus"; Stikerku "bisa buat perkategori", "jangan berpatok 3 stiker tapi bebas"; "setiap kali ada stiker di stikerku langsung bisa ekspor ke whatsApp terus jadi jangan nunggu di perbaharui", "selalu bisa ekspor ke whatsApp"; dan "tidak apa apa jika bagian video ada suaranya, dan juga bagian suara itu hanya opsi kalau video yang kita upload mau ganti suara aslinya". Pertanyaan pilihan yang saya ajukan dilewati, jadi saya memakai pilihan yang saya sarankan: di ponsel langkah ditampilkan satu per satu dan berpindah ke samping, di laptop berdampingan; tombol ekspor selalu aktif dan kategori yang sudah ada di WhatsApp dikirim sebagai paket baru; pesan "paling sedikit 3" diganti kalimat tanpa angka; batas 30 per kategori tetap.

Diuji di website hasil build produksi (`out/`) di browser bawaan aplikasi Claude, 375 × 812 (ponsel) dan 1280 × 800 (laptop). Video uji `tiktok_style_34s_kecil.mp4` (720 × 1280, 34 dtk, ada suara AAC), salinan 6 detiknya tanpa jalur suara, dan `sound_40s.mp3`. File hasil diserahkan ke `tools/preview_server.py` lalu diperiksa dengan ffmpeg.

| Uji | Hasil |
|---|---|
| Uji unit web, pemeriksaan tipe, build | 48 uji lolos. Baru di `tests/packfill.test.ts`: kategori yang belum ada di WhatsApp memakai pengenalnya sendiri; yang sudah ada dikirim dengan pengenal berikutnya (`pack_x` → `pack_x.2` → `pack_x.3`); 50 kali berturut-turut semua pengenal tetap sah untuk WhatsApp dan sisi Android |
| Ponsel 375 × 812, tanpa video | Satu baris kepala (logo dan tab), kotak Video, lalu tombol langkah **1 Video · 2 Suara · 3 Buat** berjejer |
| Pilih video bersuara | Pratinjau di atas, pengaturan klip di langkah 1. Langkah 2 langsung **Suara asli**: "Suara asli video ikut otomatis, persis sesuai potongan video." Ringkasan langkah 3: "1 stiker 5,0 dtk · suara 5,0 dtk" |
| Geser ke samping (sentuhan buatan) | Dari langkah 2 geser ke kiri: langkah 3; ke kanan: kembali ke 2, lalu 1. Menyeret jendela klip **tidak** berpindah langkah |
| Buat dan simpan 1 stiker dengan suara asli | Lolos aturan WhatsApp. Suara 5,0 dtk, Ogg Opus 48 kHz, 31 KB. Kecocokan naik-turun kerasnya dengan suara video detik 0 sampai 5: 0,983; dengan lagu lain: 0,031 |
| Klip 25 dtk, suara asli, 3 stiker berurutan | 3 stiker × 8,3 dtk, suara masing-masing 8,33 dtk. Kecocokan stiker 1, 2, 3 dengan potongan video ke-1, ke-2, ke-3: 0,992, 0,876, 0,771; dengan potongan lain paling tinggi 0,163. Jadi tiap stiker membawa potongan suaranya sendiri |
| Video tanpa jalur suara | "Suara video ini tidak terbaca, jadi stikernya senyap. Pilih Ganti suara kalau mau memberi suara." Ringkasan: tanpa suara |
| **Ganti suara** → `sound_40s.mp3` | Nama file tampil, ringkasan "suara 5,0 dtk". **Kembali ke suara asli** memilih Suara asli lagi |
| **Tanpa suara**, buat stiker | Rincian file: "Suara: Tidak ada (stiker senyap)" |
| Hasil stiker | Pilihan **Simpan ke kategori** tampil di atas tombol Simpan (dulu tersembunyi di Pengaturan lain). "Tersimpan di kategori "Stiker Suaraku" (4 stiker)." |
| Stikerku, ponsel | Baris "Kategori · Stiker Suaraku · + Kategori baru" berjejer dan bisa digeser ke samping, tanpa garis gulir |
| Laptop 1280 × 800 | Video, Suara, Buat berdampingan dalam tiga kolom; tombol langkah tidak tampil |

Tidak diuji di sini: aplikasi Android (lihat 6.14), tombol ekspor yang selalu aktif dan pengiriman sebagai paket baru di WhatsApp sungguhan, geser ke samping dengan jari di ponsel sungguhan, membaca suara asli dari video ponsel sungguhan dan video panjang di ponsel bermemori kecil.

### 6.14 APK 1.2.0 dengan logo baru (18 Des 2026)

| Uji | Hasil |
|---|---|
| Uji unit Android | 43 uji lolos |
| Tanda tangan, izin, versi | Sertifikat SHA-256 `6c9658…9d2e`, sama; tanpa izin internet; versionCode 9, versionName 1.2.0 |
| Isi APK | Nama file bagian situs di `assets/public/index.html` sama dengan `out/index.html`; `logo.png` ada |
| Emulator Android 14 (API 34): APK 1.1.5 dipasang dan dibuka, lalu 1.2.0 dipasang di atasnya | Berhasil, versi 1.2.0 |
| Daftar aplikasi | Ikon baru tampil utuh di dalam lingkaran putih, sama dengan gambar dari pemilik proyek |
| Layar pembuka | Logo baru di atas lingkaran putih, latar gelap |
| Layar pertama | Logo baru di pojok kiri atas, tombol langkah **1 Video · 2 Suara · 3 Buat** |
| Video 34 dtk (720 × 1280 H.264 dengan suara AAC) lewat pemilih foto Android | Terbuka. Langkah 2: "Suara asli video ikut otomatis, persis sesuai potongan video." Langkah 3: "1 stiker 5,0 dtk · suara 5,0 dtk" |
| Buat stiker | Selesai dalam sekitar 2 menit (emulator lambat), "Lolos aturan WhatsApp" |
| Simpan Stiker → Lanjut ke ekspor WhatsApp | Kategori "Stiker Suaraku" berisi 1 stiker. Panel **Ekspor ke WhatsApp** tampil di atas daftar stiker; tombolnya **aktif** walaupun isinya 1 stiker, dengan kalimat "Berapa pun isinya, kategori ini bisa diekspor. …" |
| Ketuk Ekspor ke WhatsApp, dengan paket kosong bernama `com.whatsapp` (versi 2.26.48.78, tanpa kode) yang dipasang hanya supaya tombol tampil. **Ini bukan WhatsApp** | Pemeriksaan sisi Android lolos dan kategori tersimpan di penyedia data (`files/packs/pack_…`). Lalu "WhatsApp tidak bisa dibuka.", seperti seharusnya untuk paket tiruan tanpa layar |

Tidak diuji: ekspor ke WhatsApp sungguhan dengan 1.2.0, termasuk ekspor ulang sebagai paket baru (bagian 7 nomor 15).

### 6.15 Versi 1.2.1: suara asli selalu diambil, stiker kosong pengisi paket, Unduh Aplikasi (18 Des 2026)

Diuji di website hasil build produksi di browser bawaan aplikasi Claude (Chromium) dan di APK 1.2.1 pada emulator Android 14 (WebView 113). Video uji dibuat dengan ffmpeg dari `tiktok_style_34s_kecil.mp4`, masing-masing 10 detik dengan suara dalam format yang berbeda, ditambah video berisi bunyi bip pada detik 0,5 / 1,3 / 2,0 / 3,7 / 4,1.

| Uji | Hasil |
|---|---|
| Uji unit web, pemeriksaan tipe, build | 54 uji lolos (6 uji baru: jalur suara MP4 dibaca dan dipisah tanpa menggeser isi file, file yang tidak bisa ditambah; paket 1 → A + 2 kosong, 2 → A B + 1 kosong, tidak ada stiker yang digandakan; stiker kosong lolos aturan WhatsApp) |
| Uji unit Android | 43 uji lolos |
| Browser: cara cepat membaca suara, per format | AAC, Opus, FLAC, MP3, PCM terbaca. AC-3, E-AC-3, AMR-NB, AMR-WB, ALAC tidak (Chromium memang tidak punya pengurainya) |
| Browser: video dengan jalur E-AC-3 lalu AAC | Dulu gagal; sekarang jalur AAC dicoba sendiri dan terbaca: "Suara asli video ikut otomatis" |
| Video tanpa jalur suara | "Video ini memang tidak punya suara…", tombol Buat stiker tidak aktif sampai Ganti suara atau Tanpa suara dipilih |
| AC-3 di browser komputer | Cara cadangan berhenti dalam 3 detik karena browser tidak mengurai suaranya sama sekali; tampil "Suara video ini belum terambil" dan Coba lagi, tombol Buat tidak aktif |
| Cara rekam dipaksa (penguraian cepat sengaja digagalkan), browser, video AAC 10 dtk | Selesai dalam 6 detik. Suara stiker dibanding stiker dari cara cepat: kemiripan selubung 0,93, keras sama, selisih waktu 0 ms (ketelitian 10 ms) |
| Cara rekam dipaksa, APK di emulator, video bip 6 dtk | Selesai sekitar 4 detik. Lima bip di suara stiker mulai dan berhenti tepat di 0,5–0,7 / 1,3–1,4 / 2,0–2,5 / 3,7–3,8 / 4,1–4,6 dtk (ketelitian 5 ms); nada 440 Hz pada video lain tetap 440 Hz |
| APK: AAC, dua jalur suara, tanpa suara, AC-3, AMR | AAC dan dua jalur: suara ikut. Tanpa suara: pesan jujur. AC-3 dan AMR: "belum terambil", karena emulator tidak punya pengurai keduanya (ponsel yang bisa memutarnya akan terekam) |
| Stiker kosong | 124 byte, Animated WebP 512 × 512, 2 gambar 500 ms. Diurai Chromium dan ffmpeg: semua piksel tembus pandang |
| Ekspor kategori berisi 1 stiker, dengan paket kosong bernama `com.whatsapp` (2.26.48.78) dan `com.whatsapp.w4b` (2.24.1.5). **Keduanya bukan WhatsApp** | Dua tombol ekspor aktif; untuk Business 2.24.1.5 tampil peringatan bahwa stiker masuk tanpa suara. Penyedia data menyajikan 3 baris: stiker asli dengan suaranya, lalu `blank-1.webp` dan `blank-2.webp` tanpa suara, emoji ⬜, teks "Kosong"; file kosong yang tersaji sama persis dengan yang diuji |
| Unduh Aplikasi (website, 375 × 812) | Judul "Unduh Aplikasi", `.apk` Android Package (ke halaman rilis terbaru) dan `.ipa` iOS App Store Package · belum tersedia (tidak bisa ditekan) |
| APK 1.2.1 dipasang di atas 1.2.0 | Berhasil; stiker yang tersimpan tetap ada. Tanda tangan `6c9658…9d2e` sama, tanpa izin baru, bagian situs sama dengan build website |

Tidak diuji: cara rekam di ponsel nyata dengan video yang suaranya AC-3, E-AC-3 atau AMR; stiker kosong di WhatsApp sungguhan; WhatsApp Business sungguhan.

## 7. Yang belum diuji

Ditulis apa adanya. Tidak satu pun butir di bawah ini boleh dianggap berhasil.

| No | Yang belum diuji | Mengapa belum |
|---|---|---|
| 1 | **Empat dari enam bukti WhatsApp di ponsel nyata** (4.1): stiker bergerak, suara asli tidak terdengar, stiker terkirim, penerima bisa memutar suara | Pemilik proyek melaporkan bukti 1 (masuk ke WhatsApp) dan 4 (suara berbunyi) berhasil (4.3). Yang lain belum dilaporkan |
| 2 | **Ekspor ke WhatsApp** yang ditolak atau dibatalkan di ponsel nyata | Ekspor yang berhasil sudah terjadi di ponsel pemilik proyek (4.3). Jalur gagal hanya diuji dengan jawaban karangan (6.3) |
| 3 | WhatsApp Business, dan WhatsApp versi di bawah 2.26.48.10 | Sama dengan nomor 1. Laporan pengguna lain menyebut WhatsApp Business masih menolak pack bersuara |
| 4 | Kecepatan dan pemakaian memori di ponsel nyata, terutama ponsel dengan memori kecil | Tidak ada ponsel yang tersambung. Di browser komputer, video 4K 5 detik selesai dalam 9 detik |
| 5 | Apakah suara benar-benar terdengar di aplikasi Android | Emulator berjalan tanpa keluaran suara. File suaranya sudah diperiksa di luar emulator |
| 6 | Android selain versi 14, dan WebView selain versi 113 | Hanya satu emulator yang dipakai |
| 7 | Firefox, Safari, dan iPhone untuk website | Belum dijalankan |
| 8 | Video yang **benar-benar diunduh dari TikTok**, dan video rekaman ponsel nyata | Bentuknya sudah diuji di browser dengan file buatan ffmpeg (6.6 a): HEVC, HDR, potret, `.mov`, 6 menit, gerak cepat. File aslinya belum |
| 9 | Memasang pembaruan di atas versi 1.0.0 **di ponsel nyata** | Di emulator sudah diuji dengan 1.0.1 (6.5); di ponsel belum |
| 10 | Video tepat di sekitar batas 50 MB dari kamera ponsel nyata | File uji dibuat dengan ffmpeg, bukan direkam ponsel |
| 11 | Lamanya dan pemakaian memori saat membuat 3 stiker dari klip 30 detik di ponsel, dan versi 1.1.2 di aplikasi Android di ponsel | Di website 1.1.2, ponsel pemilik proyek sudah berhasil membuat stiker bersuara (laporannya di 6.9); angka waktu dan memori tidak dilaporkan. Aplikasi Android 1.1.2 baru dijalankan di emulator |
| 12 | Pesan Indonesia dari sisi Android saat ekspor (jawaban WhatsApp: ditambahkan, dibatalkan, ditolak) | Butuh WhatsApp. Layar sederhana dan pembuatan stiker di aplikasi 1.1.2 sudah diuji di emulator (6.9) |
| 13 | Tiga stiker berurutan masuk ke WhatsApp dan dikirim satu per satu | Ekspor berhasil di ponsel (4.3), tetapi tidak dilaporkan jenis stiker mana yang dicoba |
| 14 | Stiker dipercepat (1.1.5) dari video ponsel sungguhan: geraknya, dan apakah WhatsApp memutarnya dengan lancar | Diuji di browser dan emulator dengan video buatan ffmpeg (6.12). Ekspor berhasil di ponsel (4.3), tetapi tidak dilaporkan jenis stiker mana yang dicoba |
| 15 | Ekspor ulang kategori yang sudah ada di WhatsApp (1.2.0): apakah WhatsApp langsung menampilkan jendela tambah dengan isi terbaru, dan apa yang terjadi pada paket lamanya setelah aplikasi berhenti menyediakannya | Butuh WhatsApp sungguhan. Aturan pengenalnya diuji unit (6.13); paket pengganti kosong di emulator tidak bisa menjawab "ditambahkan" |
| 16 | Suara asli video (1.2.0) di ponsel: video TikTok dan rekaman kamera sungguhan, dan video panjang di ponsel bermemori kecil (seluruh suaranya dibaca ke memori) | Diuji di browser komputer dengan video buatan ffmpeg (6.13) |
| 17 | Geser ke samping antar-langkah dengan jari di ponsel sungguhan | Diuji dengan sentuhan buatan di browser (6.13) |
| 18 | Suara asli (1.2.1) dari video ponsel yang dulu memunculkan "Suara video ini tidak terbaca", dan cara rekam dengan suara AC-3, E-AC-3 atau AMR di ponsel yang bisa memutarnya | Videonya tidak ada di sini; emulator tidak punya pengurai AC-3 dan AMR (6.15) |
| 19 | ~~Bagaimana WhatsApp sungguhan menampilkan stiker kosong pengisi paket (1.2.1)~~ | Terjawab 18 Des 2026 (4.3): di WhatsApp 2.26.49.80 jendela tambah dan baki stiker hanya menampilkan stiker pemilik proyek |
| 20 | Aplikasi iPhone | Belum dibuat: butuh akun Apple Developer dan Xcode |

