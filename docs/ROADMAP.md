# Roadmap — Sound Sticker Maker

| | |
|---|---|
| Tanggal | 16 Desember 2026 |
| Status | **Versi 1.0.0 dirilis 16 Des 2026** atas permintaan pemilik proyek ("harus selesai sampai Rilis"). Yang masih terbuka: bukti WhatsApp di ponsel nyata (Phase 1b dan bagian akhir Phase 4) |

Roadmap ini mengikuti rekomendasi di [ARCHITECTURE.md](ARCHITECTURE.md): editor berbasis web yang dibungkus menjadi aplikasi Android. Bila pemilik proyek memilih platform lain, Phase 2 sampai 5 disesuaikan.

## Aturan kerja

- Tiap phase baru dimulai setelah phase sebelumnya disetujui pemilik proyek.
- Tidak ada deployment production dan tidak ada rilis tanpa persetujuan.
- Tidak ada pengujian WhatsApp yang dinyatakan berhasil berdasarkan simulasi.
- Setiap pembaruan di-commit dengan pesan yang jelas dan di-push ke repository.

## Ringkasan phase

| Phase | Isi | Ukuran kerja | Status |
|---|---|---|---|
| 1 | Riset dan perencanaan | kecil | Selesai; platform disetujui 16 Des 2026 |
| 1b | Bukti jalur ekspor di ponsel nyata | kecil | Aplikasi uji siap dan berjalan di emulator Android 14; **hasil uji di ponsel pemilik proyek belum ada** |
| 2 | UI/UX | sedang | Selesai 16 Des 2026 (langsung sebagai aplikasi jadi, bukan halaman contoh) |
| 3 | Development | besar | Selesai 16 Des 2026: M1 sampai M9 |
| 4 | Testing | sedang | Uji otomatis, uji browser, dan uji emulator selesai. Di ponsel pemilik proyek (17 Des 2026, APK 1.1.5): stiker masuk ke WhatsApp dan suaranya berbunyi; **empat bukti lain belum dilaporkan** |
| 5 | Release | kecil | Versi 1.0.0 dirilis 16 Des 2026: website dan APK. Versi 1.0.1 (batas file video 50 MB) menyusul di hari yang sama. Website 1.1.0 (klip 30 detik menjadi 3 stiker, Bahasa Indonesia, layar lebih sederhana) juga di hari yang sama, disusul website 1.1.1 dan 1.1.2; APK-nya tidak diterbitkan. APK 1.1.2 diterbitkan 17 Des 2026 supaya stiker bisa diekspor ke WhatsApp; 1.1.3 sampai 1.1.5 menyusul di hari yang sama (1.1.5: 1 stiker dipercepat, klip paling panjang 25 detik) |

## Phase 1 — Research & Planning

Hasil: [PRD](PRD.md), [kelayakan teknis](TECHNICAL_FEASIBILITY.md), [integrasi WhatsApp](WHATSAPP_INTEGRATION.md), [arsitektur](ARCHITECTURE.md), roadmap ini, dan [rencana pengujian](TESTING.md).

Yang dibutuhkan dari pemilik proyek: keputusan K1 sampai K4 di [PRD bagian 12](PRD.md#12-asumsi-dan-keputusan-yang-masih-terbuka).

## Phase 1b — Bukti jalur ekspor

**Status 16 Des 2026.** Disetujui. Aplikasi uji sudah dibuat di [spike/export-proof](../spike/export-proof/README.md) dan lolos pemeriksaan di Mac. Langkah uji di ponsel ada di [TESTING.md](TESTING.md) bagian 4.4. Hasil dari ponsel belum ada.

**Kenapa diusulkan.** Seluruh proyek bergantung pada satu hal: WhatsApp di ponsel nyata menerima pack bersuara dari aplikasi kita dan memutar suaranya. Jalur resminya baru dibuka 10 Desember 2026, masih diluncurkan bertahap di sisi server WhatsApp, dan sudah ada laporan pack yang ditolak atau suaranya tidak terbaca. Lebih murah mengetahui ini dalam satu hari daripada setelah seluruh editor selesai.

**Isinya.** Satu aplikasi uji Android yang sangat kecil, tanpa editor:

- berisi 3 stiker bergerak dan 3 suara yang dibuat dari file uji dengan resep resmi,
- menyerahkan pack ke WhatsApp lewat mekanisme resmi,
- menampilkan jawaban WhatsApp apa adanya.

**Yang dibutuhkan dari pemilik proyek.** Satu ponsel Android dengan WhatsApp versi 2.26.48.10 ke atas, kesediaan memasang file APK uji, dan satu kontak penerima untuk uji kirim.

**Hasil yang mungkin.**

| Hasil | Tindak lanjut |
|---|---|
| Keenam bukti terpenuhi | Lanjut ke Phase 2 dengan keyakinan penuh |
| Pack masuk tetapi suara belum terbaca | Fitur belum sampai ke akun itu. Coba akun atau ponsel lain, atau tunggu peluncuran WhatsApp sambil mengerjakan Phase 2 |
| Pack ditolak | Baca alasan dari WhatsApp, perbaiki file, ulangi. Bila tetap ditolak, laporkan ke WhatsApp dan tinjau ulang rencana |

Aplikasi uji ini dibuang setelah selesai. Kodenya tidak menjadi bagian produk, tetapi bagian jembatan ke WhatsApp bisa dipakai ulang.

## Phase 2 — UI/UX

| Langkah | Selesai bila |
|---|---|
| Design system: warna, huruf, jarak, sudut, komponen dasar | Tercatat sebagai token yang dipakai kode |
| Desain layar editor utama | Semua bagian di brief ada: unggah video, unggah audio, pratinjau, timeline video, waveform audio, kontrol, Save, Export, progres, Reset |
| Susunan responsif | Layar ponsel 360 px sampai desktop; ponsel nyaman dengan satu tangan |
| Alur pengguna dan semua keadaan | Kosong, memuat, memproses, berhasil, gagal, "x dari 3 stiker", WhatsApp terlalu lama |
| Komponen yang bisa dipakai ulang | Tombol, slider, timeline, kartu, dialog, toast |

Hasil Phase 2 ditunjukkan dulu ke pemilik proyek sebagai halaman yang bisa dibuka, sebelum Phase 3.

> **Yang terjadi:** pada 16 Des 2026 pemilik proyek meminta aplikasi diselesaikan sampai rilis, sehingga Phase 2 dan 3 dikerjakan bersama dan hasilnya langsung berupa aplikasi jadi. Token desain ada di `app/globals.css`, komponen dasar di `components/ui.tsx`.

## Phase 3 — Development

| Tahap | Isi | Selesai bila |
|---|---|---|
| M1 | Setup proyek: kerangka web, pemeriksaan otomatis, kerangka aplikasi Android | Perintah cek lolos; aplikasi kosong terpasang di ponsel |
| M2 | Mesin video: baca video, buang audio, trim, crop, 512 × 512, Animated WebP, kompresi otomatis sampai muat | File hasil lolos pemeriksa aturan; tidak pernah di atas 500 KB |
| M3 | Mesin audio: baca audio, trim, posisi mulai, volume, normalisasi, tulis `.opus` | File hasil lolos pemeriksa aturan; tanpa celah waktu |
| M4 | Pemeriksa aturan WhatsApp sebagai satu modul | Menangkap setiap pelanggaran di [WHATSAPP_INTEGRATION.md](WHATSAPP_INTEGRATION.md) |
| M5 | Editor: timeline, crop, waveform, kontrol | Semua kebutuhan A sampai E di PRD |
| M6 | Pratinjau langsung | Kebutuhan F di PRD |
| M7 | Simpan lokal, koleksi, pack, unduh | Kebutuhan H dan J di PRD |
| M8 | Jembatan WhatsApp di Android | Kebutuhan I di PRD, dibuktikan di ponsel nyata |
| M9 | Versi website: editor dan unduhan, dengan penjelasan jujur soal ekspor | Tidak ada tombol ekspor palsu |

M2, M3, dan M4 tidak bergantung satu sama lain. M8 bergantung pada M4 dan M7.

> **Status 16 Des 2026:** M1 sampai M9 selesai dibangun. M8 lolos uji otomatis dan berjalan di emulator, tetapi syarat "dibuktikan di ponsel nyata" **belum terpenuhi**.

## Phase 4 — Testing

Unit test, integration test, end-to-end test, uji kinerja dan memori, lalu uji WhatsApp di perangkat nyata. Rinciannya di [TESTING.md](TESTING.md).

Phase ini selesai bila enam bukti WhatsApp terpenuhi di ponsel nyata dan dicatat beserta versi WhatsApp, model ponsel, dan tanggalnya.

> **Status 16 Des 2026:** semua pengujian yang bisa dilakukan tanpa ponsel sudah selesai dan tercatat di [TESTING.md](TESTING.md) bagian 6. Enam bukti WhatsApp belum ada, jadi phase ini **belum selesai** menurut ukurannya sendiri.

## Phase 5 — Release

Optimasi akhir, tinjauan keamanan dan privasi, dokumentasi, verifikasi build, lalu pengemasan sesuai platform yang disetujui. Tidak ada yang dipublikasikan tanpa persetujuan pemilik proyek.

> **Status 16 Des 2026:** versi 1.0.0 dirilis atas permintaan pemilik proyek: website di https://sound-sticker-maker.vercel.app dan APK di halaman Releases. Caranya dan catatan rilisnya ada di [RELEASE.md](RELEASE.md). Rilis ini dibuat **sebelum** bukti WhatsApp di ponsel nyata ada, dan itu ditulis jelas di catatan rilis dan README.

## Risiko dan keterbatasan

| No | Risiko | Kemungkinan | Dampak | Penanganan |
|---|---|---|---|---|
| R1 | Jalur resmi suara stiker baru berumur 6 hari; aturannya masih berubah (batas ukuran suara diturunkan 14 Des 2026) | Tinggi | Sedang | Semua batas disimpan di satu modul; dokumen resmi diperiksa ulang sebelum Phase 3 dan sebelum rilis |
| R2 | Fitur diluncurkan bertahap di sisi server WhatsApp. Ada laporan WhatsApp menerima pack tetapi tidak membaca suaranya walaupun versinya sudah cukup | Sedang | Tinggi | Phase 1b di ponsel nyata sebelum membangun editor. Aplikasi memberi tahu pengguna dengan jujur bila suara tidak terbaca |
| R3 | WhatsApp Business Android menolak semua pack bersuara (laporan terbuka, 15 Des 2026) | Tinggi saat ini | Sedang | Utamakan WhatsApp biasa. Pesan khusus untuk WhatsApp Business. Pantau laporannya |
| R4 | Batas 500 KB membuat stiker panjang terlihat kurang tajam | Pasti | Sedang | Kompresi adaptif; anjuran 2 sampai 5 detik; penunjuk kualitas sebelum menyimpan |
| R5 | Kecepatan dan memori di ponsel kelas bawah | Sedang | Sedang | Proses per frame di latar, tidak memuat seluruh video; bila masih lambat, bagian konversi dipindah ke kode Android asli tanpa mengubah tampilan |
| R6 | Perangkat tidak bisa membaca format tertentu (misalnya video HEVC dari iPhone) | Sedang | Rendah | Pesan yang jelas dan saran format; daftar format yang diuji |
| R7 | Pack minimal 3 stiker menambah langkah sebelum ekspor pertama | Pasti | Sedang | Penunjuk "x dari 3"; keputusan K2 |
| R8 | Suara dan animasi tidak bisa dipastikan sinkron di dalam WhatsApp, karena suara diputar saat diketuk | Sedang | Sedang | Diuji di Phase 1b; pratinjau meniru perilaku WhatsApp; tombol samakan durasi |
| R9 | Pembagian aplikasi Android: aturan verifikasi pengembang Google berlaku di Indonesia sejak 30 Sep 2026 untuk toko aplikasi, dan direncanakan meluas pada 2027 | Sedang | Sedang | Mulai dengan APK langsung; siapkan akun pengembang gratis (distribusi terbatas) atau Google Play sebelum rilis umum |
| R10 | Hak cipta: pengguna memakai musik atau video milik orang lain | Sedang | Sedang | Pengingat sebelum ekspor; aplikasi tidak mengunduh, tidak menyimpan, tidak membagikan konten |
| R11 | iPhone: Mac ini belum punya Xcode, Apple ketat terhadap aplikasi stiker, biaya tahunan | Tinggi bila dikerjakan | Sedang | Ditunda sampai Android terbukti (keputusan K3). 18 Des 2026: pemilik proyek memilih "Pakai website dulu" untuk pengguna iPhone |
| R12 | Di Android, pack kemungkinan hilang dari WhatsApp bila aplikasi dihapus | Sedang | Rendah | Diuji; pengguna diberi tahu |
| R13 | Editor bawaan WhatsApp makin merata sehingga kebutuhan aplikasi terpisah berkurang | Sedang | Sedang | Unggul di kontrol: potong, crop, posisi suara, volume, koleksi |

**Keterbatasan yang tidak bisa dihindari**

- Ekspor ke WhatsApp hanya dari aplikasi yang terpasang, bukan dari website.
- Stiker paling lama 10 detik, 512 × 512 piksel, 500 KB. Suara paling lama 10 detik.
- Suara tidak diputar otomatis; penerima harus mengetuk stiker.
- Penerima butuh WhatsApp versi yang mendukung suara stiker.

## Perkiraan biaya infrastruktur

| Kebutuhan | Biaya | Catatan |
|---|---|---|
| Repository GitHub | Rp 0 | Publik |
| Server, database, penyimpanan cloud, API berbayar | Rp 0 | Tidak dipakai sama sekali |
| Hosting website (Vercel, paket gratis) | Rp 0 | Hanya halaman statis; paket gratis Vercel untuk pemakaian pribadi non-komersial |
| Membangun aplikasi Android | Rp 0 | Peralatan Android sudah terpasang di Mac ini |
| Membagikan file APK langsung | Rp 0 | Lihat R9 |
| Akun pengembang Android distribusi terbatas | Rp 0 | Opsional; menurut dokumen Google untuk jumlah perangkat terbatas lewat undangan |
| Google Play | US$ 25 sekali bayar | Opsional. Akun pribadi baru wajib uji tertutup dengan 12 penguji selama 14 hari sebelum bisa rilis |
| Apple Developer Program | US$ 99 per tahun | Hanya bila versi iPhone dikerjakan, ditambah pemasangan Xcode |
| Domain sendiri | Opsional | Tidak diperlukan untuk berfungsi |

**Biaya berjalan bulanan: Rp 0.** Sumber angka ada di [TECHNICAL_FEASIBILITY.md](TECHNICAL_FEASIBILITY.md).

## Langkah berikutnya yang disarankan

1. **Pasang APK terbaru (1.0.1) di ponsel Android dengan WhatsApp 2.26.48.10 atau lebih baru**, buat tiga stiker bersuara, lalu tekan Export to WhatsApp. Catat enam bukti di [TESTING.md](TESTING.md) bagian 4.
2. Bila WhatsApp menolak atau suaranya tidak terdengar: salin isi "What WhatsApp has read" dan jawaban WhatsApp dari layar ekspor. Dua hal itu cukup untuk mengetahui letak masalahnya.
3. Cadangkan kunci tanda tangan aplikasi (lihat [RELEASE.md](RELEASE.md)).
4. Bila stiker dari fitur 1.1.0 ingin dimasukkan ke WhatsApp: terbitkan APK 1.1.0. Website tidak bisa menyerahkan stiker ke WhatsApp, dan APK yang beredar (1.0.1) belum punya fitur itu.
5. Setelah ekspor terbukti: uji di Firefox, dan pertimbangkan Google Play. Terjemahan Indonesia sudah selesai di 1.1.0.
