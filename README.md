# Sound Sticker Maker

Mengubah video menjadi **stiker WhatsApp bergerak dengan suara pilihan sendiri**. Semua diproses di perangkat pengguna. Gratis, tanpa akun, tanpa iklan, tanpa watermark.

> **Status: Phase 1 (riset dan perencanaan) selesai. Platform disetujui 16 Desember 2026.**
> Sedang berjalan: Phase 1b, bukti jalur ekspor di ponsel nyata. Aplikasi uji sudah siap di [spike/export-proof](spike/export-proof/README.md) dan menunggu dicoba di ponsel. Belum ada kode produk.

## Website

https://sound-sticker-maker.vercel.app menampilkan **halaman status proyek** (`public/index.html`). Editornya belum ada di sana.

Vercel terhubung ke repository ini: setiap push ke `main` langsung memperbarui alamat itu. Vercel hanya menyajikan isi folder `public/`.

## Temuan utama Phase 1

- **WhatsApp punya mekanisme resmi untuk ini.** Sejak 10 Desember 2026, aplikasi stiker pihak ketiga boleh menyertakan satu suara pada setiap stiker di dalam pack.
- **Suara adalah file terpisah.** File Animated WebP tidak berisi audio. Suara (`.opus`) ditautkan ke stikernya di dalam pack dan diputar saat stiker diketuk.
- **Website tidak bisa mengekspor ke WhatsApp.** Mekanisme resmi hanya bisa dipakai aplikasi yang terpasang di ponsel.
- **Pemrosesan di perangkat terbukti bisa.** Stiker bergerak dan suara Opus berhasil dibuat di browser tanpa server dan tanpa pustaka besar.
- **Batas 500 KB itu nyata.** Stiker sampai 5 detik muat dengan kualitas baik; 10 detik hanya dengan kualitas rendah.
- **Belum terbukti:** WhatsApp di ponsel nyata menerima pack buatan kita. Fiturnya masih diluncurkan bertahap.

## Dokumen

| Dokumen | Isi |
|---|---|
| [docs/PRD.md](docs/PRD.md) | Kebutuhan produk dan kriteria diterima |
| [docs/TECHNICAL_FEASIBILITY.md](docs/TECHNICAL_FEASIBILITY.md) | Laporan kelayakan teknis beserta sumbernya |
| [docs/WHATSAPP_INTEGRATION.md](docs/WHATSAPP_INTEGRATION.md) | Mekanisme resmi WhatsApp: aturan stiker, suara, dan pack |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Pilihan platform, rekomendasi, dan arsitektur yang diusulkan |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Tahapan kerja, risiko, dan biaya |
| [docs/TESTING.md](docs/TESTING.md) | Hasil percobaan Phase 1 dan rencana pengujian |

## Platform (disetujui 16 Desember 2026)

Editor berbasis web (Next.js, TypeScript, Tailwind CSS, pemrosesan di sisi pengguna) yang dibungkus menjadi **aplikasi Android** dengan satu plugin kecil untuk menyerahkan pack ke WhatsApp. Versi website tetap ada sebagai editor dan unduhan, tanpa tombol ekspor. Versi iPhone ditunda.

Alasan dan pilihan lainnya ada di [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Tahapan

| Phase | Isi | Status |
|---|---|---|
| 1 | Riset dan perencanaan | Selesai; platform disetujui |
| 1b | Bukti jalur ekspor di ponsel nyata | Aplikasi uji siap, menunggu uji di ponsel |
| 2 | UI/UX | Belum dimulai |
| 3 | Development | Belum dimulai |
| 4 | Testing | Belum dimulai |
| 5 | Release | Belum dimulai |

## Prinsip proyek

- Tanpa API berbayar, registrasi, login, langganan, iklan, watermark, atau batas pemakaian buatan.
- Tanpa server, database, dan penyimpanan cloud. Video dan audio pengguna tidak meninggalkan perangkatnya.
- Tanpa pengunduh media sosial dan tanpa galeri publik.
- Tidak ada tombol ekspor palsu, dan tidak ada pengujian WhatsApp yang dinyatakan berhasil berdasarkan simulasi.
- Proyek ini berdiri sendiri dan tidak digabung dengan proyek lain.
