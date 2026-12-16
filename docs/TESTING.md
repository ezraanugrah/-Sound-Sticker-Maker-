# Pengujian — Sound Sticker Maker

| | |
|---|---|
| Tanggal | 16 Desember 2026 |
| Status | Phase 1. Yang sudah diuji hanya **percobaan kelayakan** di bagian 2. Aplikasinya belum ada, jadi belum ada pengujian aplikasi |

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
| 3 | Audio asli video tidak terdengar | Mengetuk stiker hanya memutar audio pilihan. Video uji sengaja memakai suara asli yang mudah dikenali |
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
| | | | | | | | |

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

Belum ada hasil. Uji ini menunggu ponsel pemilik proyek.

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

## 5. Yang belum diuji

Semua hal tentang aplikasi, karena aplikasinya belum dibuat. Dari percobaan Phase 1, yang masih terbuka:

- WhatsApp menerima file buatan kita (Phase 1b).
- Kecepatan dan memori di ponsel.
- Video dengan gerakan cepat seperti video TikTok.
- Membaca video langsung di browser (percobaan 2.3 memakai gambar buatan, bukan video).
- Browser selain Chromium.
