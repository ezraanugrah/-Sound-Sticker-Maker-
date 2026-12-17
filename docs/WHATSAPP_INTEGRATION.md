# Integrasi WhatsApp — mekanisme resmi stiker bersuara

| | |
|---|---|
| Diperiksa pada | 16 Desember 2026 |
| Sumber utama | Repository resmi [WhatsApp/stickers](https://github.com/WhatsApp/stickers) (perubahan terakhir 14 Desember 2026): README Android, README iOS, kode contoh, dan halaman pengumuman |
| Status | Semua isi dokumen ini berasal dari dokumen dan kode resmi, kecuali bagian yang diberi tanda **laporan pihak lain** atau **belum diketahui** |

## 1. Jawaban singkat

**Ya, stiker bergerak dengan suara pilihan sendiri bisa dimasukkan ke WhatsApp lewat mekanisme resmi.**

- Sejak **10 Desember 2026** aplikasi stiker pihak ketiga boleh menyertakan satu suara pada setiap stiker di dalam pack. Pengumuman resminya: [Sticker Sounds](https://github.com/WhatsApp/stickers/wiki/Sticker-Sounds).
- Jalurnya sama dengan jalur stiker pihak ketiga yang sudah lama ada: sebuah **aplikasi** Android atau iOS menyerahkan satu *pack* stiker, lalu pengguna mengonfirmasi di dalam WhatsApp.
- Suara adalah **file terpisah** yang ditautkan ke stikernya di dalam pack. File Animated WebP sendiri tidak berisi audio.
- **Website atau PWA tidak bisa memakai jalur ini.** Penjelasannya di bagian 7.

## 2. Versi WhatsApp yang dibutuhkan

| Platform | Versi minimum untuk suara stiker |
|---|---|
| WhatsApp untuk Android | 2.26.48.10 |
| WhatsApp untuk iOS | 2.26.48.23 |

Perilaku resmi pada versi lain:

- Versi lama WhatsApp **mengabaikan** suara dan menambahkan pack tanpa suara.
- Versi yang sudah mendukung suara **menolak seluruh pack** bila ada satu saja suara yang tidak terbaca atau melanggar aturan.

## 3. Aturan stiker bergerak

| Hal | Aturan |
|---|---|
| Format | WebP bergerak (Animated WebP) |
| Ukuran gambar | Tepat 512 × 512 piksel |
| Ukuran file | Paling besar 500 KB (kode contoh menghitungnya sebagai 500 × 1024 byte) |
| Durasi total | Paling lama 10 detik (10.000 ms) |
| Durasi tiap frame | Minimal 8 ms |
| Jumlah frame | Lebih dari satu |
| Frame pertama | WhatsApp berhenti di frame pertama setelah animasi berulang, jadi frame pertama sebaiknya sudah "utuh" |
| Latar | Stiker bisa tampil di atas latar apa pun |

## 4. Aturan suara stiker

| Hal | Aturan |
|---|---|
| Jumlah | Paling banyak satu suara per stiker, boleh tanpa suara |
| Format | Opus dalam wadah Ogg berekstensi `.opus`, **atau** AAC dalam wadah MP4 berekstensi `.m4a`. Ekstensi harus sesuai isi file |
| Yang dianjurkan | `.opus`, karena berperilaku sama di Android dan iOS |
| Ukuran file | Paling besar 256 KB. Dianjurkan 100 KB atau kurang |
| Durasi | Paling lama 10 detik. "Suara pendek paling baik" |
| Kanal dan kenyaringan | Dianjurkan mono dengan kenyaringan dinormalkan |
| Nama file (Android) | Paling panjang 128 karakter, tidak boleh mengandung `/` atau `..` |
| Syarat `.opus` | Tidak boleh ada celah pada cap waktunya (*Ogg granule position*) |
| Syarat `.m4a` | Tidak boleh mengandung *edit list* |
| Kapan diputar | "Plays when people tap the sticker": suara diputar saat stiker diketuk |
| Hak | "Only use sounds you created or have the rights to use" |

Catatan ukuran dari dokumen resmi: suara Opus mono 10 detik pada 32 kbps kira-kira 40 KB.

Resep resmi dengan ffmpeg:

```
ffmpeg -i input.wav -ac 1 -af "loudnorm,aresample=48000:async=1:first_pts=0" -c:a libopus -b:a 32k -map_metadata -1 my_sound.opus
ffmpeg -i input.wav -ac 1 -af loudnorm -c:a aac -b:a 64k -use_editlist 0 -map_metadata -1 my_sound.m4a
```

Masalah yang diakui resmi (*known issues*):

- Android menolak `.m4a` yang punya edit list.
- iOS menolak `.opus` yang punya celah cap waktu.
- Pada WhatsApp iOS sebelum 2.26.49, stiker dengan suara `.m4a` bisa tidak berbunyi saat diketuk di percakapan walaupun berbunyi saat pack ditambahkan.

## 5. Aturan pack

| Hal | Aturan |
|---|---|
| Jumlah stiker per pack | 3 sampai 30. Sejak 1.1.4, paket berisi 1 atau 2 stiker dikirim bersama salinan stikernya sampai genap 3 (`lib/packfill.ts`); salinan hanya berbeda nama file |
| Campuran | Semua stiker dalam satu pack harus bergerak, atau semuanya diam. Stiker bersuara dan tanpa suara boleh dicampur |
| Jumlah pack per aplikasi (Android) | 1 sampai 10 dalam contoh resmi, tiap pack ditambahkan satu per satu oleh pengguna |
| Ikon pack | Gambar diam 96 × 96 piksel, paling besar 50 KB |
| Nama pack, penerbit, pengenal | Masing-masing paling panjang 128 karakter. Pengenal hanya huruf, angka, `_`, `-`, `.`, dan spasi |
| Emoji | 1 sampai 3 per stiker (wajib di Android) |
| Teks aksesibilitas | Opsional, paling panjang 255 karakter untuk stiker bergerak |
| Versi isi (`image_data_version`) | Harus diubah setiap kali stiker, suara, atau ikon berubah, agar WhatsApp memuat ulang isi pack |
| Nama aplikasi | Tidak boleh memakai kata "WhatsApp" |

## 6. Cara kerja di tiap platform

### Android

1. Aplikasi menyediakan sebuah `ContentProvider` yang bisa dibaca WhatsApp (izin baca `com.whatsapp.sticker.READ`, `exported=true`). Lewat penyedia ini WhatsApp membaca:
   - daftar pack dan keterangannya (`/metadata`, `/metadata/<pack>`),
   - daftar stiker dalam pack (`/stickers/<pack>`),
   - isi tiap file (`/stickers_asset/<pack>/<nama file>`), termasuk **file suara**.
2. Suara ditautkan lewat kolom opsional `sticker_sound_file_name` pada daftar stiker. Kolom kosong berarti stiker tanpa suara.
3. Aplikasi membuka WhatsApp dengan *intent* `com.whatsapp.intent.action.ENABLE_STICKER_PACK` yang membawa pengenal pack, alamat penyedia, dan nama pack.
4. Pengguna mengonfirmasi di dialog milik WhatsApp.
5. WhatsApp mengembalikan hasil ke aplikasi. Bila gagal, hasilnya membawa teks alasan (`validation_error`). Aplikasi juga bisa bertanya ke WhatsApp apakah sebuah pack sudah ditambahkan.

Yang penting untuk aplikasi pembuat stiker:

- File boleh berasal dari penyimpanan aplikasi, tidak harus dari aset bawaan. README resmi memberi contoh menyajikan file dari penyimpanan lewat `ParcelFileDescriptor`. Ini yang memungkinkan stiker buatan pengguna.
- WhatsApp membaca stiker dari aplikasi. README iOS menyatakan aplikasi boleh dihapus setelah pack ditambahkan; README Android **tidak** menyatakan hal itu. Sampai terbukti lain, anggap aplikasi Android harus tetap terpasang.
- WhatsApp biasa (`com.whatsapp`) dan WhatsApp Business (`com.whatsapp.w4b`) ditangani terpisah.

### iOS

1. Aplikasi menyusun satu JSON berisi pack: ikon (PNG, base64), tiap stiker (`image_data`, WebP, base64), emoji, dan opsional `sound_data` (isi file suara, base64).
2. JSON ditaruh di papan klip sistem (`UIPasteboard`) dengan jenis data khusus `net.whatsapp.third-party.sticker-pack`, hanya lokal, kedaluwarsa 60 detik.
3. Aplikasi membuka alamat `whatsapp://stickerPack`. WhatsApp mengambil data dari papan klip dan menampilkan pratinjau pack.

Karena lewat papan klip, dokumen resmi menganjurkan tiap suara 100 KB atau kurang. Hanya satu pack per pengiriman.

Peringatan resmi: Apple ketat terhadap aplikasi yang hanya mengekspor stiker. WhatsApp sendiri menyarankan aplikasi iOS punya fungsi lebih dari itu, dan menyatakan aplikasi contohnya tidak akan diterima App Store bila dipakai apa adanya.

## 7. Kenapa website atau PWA tidak bisa mengekspor

| Platform | Yang dibutuhkan mekanisme resmi | Kenapa website tidak bisa |
|---|---|---|
| Android | Sebuah `ContentProvider` terdaftar di sistem, plus intent dengan hasil balik | Website dan PWA tidak punya komponen Android. Browser tidak bisa mendaftarkan penyedia data yang dibaca aplikasi lain |
| iOS | Menulis jenis data khusus ke papan klip sistem, lalu membuka skema `whatsapp://stickerPack` | Browser hanya boleh menulis teks, HTML, dan gambar ke papan klip. Jenis data khusus buatan halaman web disimpan dalam bentuk lain yang tidak dibaca WhatsApp |

Rincian dan sumbernya ada di [TECHNICAL_FEASIBILITY.md](TECHNICAL_FEASIBILITY.md). Kesimpulannya: bagian **Export to WhatsApp** harus berada di dalam aplikasi yang terpasang di ponsel.

## 8. Perilaku di dalam WhatsApp: yang pasti dan yang belum

| Hal | Status | Sumber |
|---|---|---|
| Suara diputar saat stiker diketuk | Pasti | README resmi |
| Pack dengan suara tidak sah ditolak seluruhnya | Pasti | README resmi |
| Suara ikut terkirim ke penerima | **Laporan pihak lain**: pengembang melaporkan stiker dari pack pihak ketiga yang dikirim dari iPhone berbunyi di Android penerima | [Issue #1181](https://github.com/WhatsApp/stickers/issues/1181) |
| Suara tidak diputar otomatis, ada ikon suara, diputar tiga kali lalu berhenti | **Laporan pihak lain** tentang fitur bawaan WhatsApp, bukan dokumen resmi untuk pengembang | WABetaInfo (25 Nov 2026), Kompas Tekno (27 Nov 2026), iGeeksBlog (8 Des 2026) |
| Apakah animasi mulai ulang saat suara diputar | **Belum diketahui** | Tidak ada di dokumen mana pun |
| Apakah suara bertahan saat stiker diteruskan atau disimpan ke favorit | **Belum diketahui** | iGeeksBlog menyebut belum terdokumentasi |
| Apakah semua akun dengan versi yang cukup baru sudah membaca suara dari pack | **Belum tentu.** Pada 10 Des 2026 seorang pengembang melaporkan WhatsApp 2.26.48.74 menerima pack tetapi tidak pernah meminta kolom suara. Pada 11 Des 2026 tim WhatsApp menjawab bahwa fitur masih diluncurkan di sisi server | [Issue #1163](https://github.com/WhatsApp/stickers/issues/1163) |
| Apa yang dilihat penerima dengan WhatsApp versi lama | **Belum diketahui** | Harus diuji |

## 9. Masalah yang sedang terbuka di sisi WhatsApp

| Masalah | Keadaan per 16 Des 2026 | Dampak untuk proyek |
|---|---|---|
| Peluncuran bertahap di sisi server: versi sudah cukup, tetapi suara belum dibaca ([#1163](https://github.com/WhatsApp/stickers/issues/1163)) | Tim WhatsApp menyebut sebagian laporan mungkin sementara dan meminta dicoba lagi | Akun pemilik proyek harus diuji lebih dulu (Phase 1b). Aplikasi tidak boleh menjanjikan suara pasti terbaca |
| WhatsApp Business Android 2.26.48.77 menolak semua pack yang punya suara, termasuk pack contoh resmi ([#1185](https://github.com/WhatsApp/stickers/issues/1185)) | Terbuka. Tim WhatsApp menjawab bahwa suara seharusnya berfungsi juga di WhatsApp Business dan sedang menyelidiki | Uji di WhatsApp biasa dulu. Untuk WhatsApp Business, siapkan pesan yang jujur bila ditolak |
| Suara pack pihak ketiga tidak berbunyi di percakapan pada iPhone ([#1181](https://github.com/WhatsApp/stickers/issues/1181)) | Ditutup. Tim WhatsApp menyebut perbaikan ada di versi iOS berikutnya | Hanya relevan bila kelak ada versi iPhone |
| File `.opus` dengan celah cap waktu ditolak iOS | Resep resmi sudah diperbarui 13 Des 2026 | Aplikasi harus menulis file Opus tanpa celah dan memeriksanya sendiri |
| Batas ukuran suara diturunkan menjadi 256 KB | Berlaku sejak 14 Des 2026 | Aturan masih bisa berubah. Batas disimpan di satu tempat dalam kode |

Fitur ini baru berumur beberapa hari, dan dokumen resminya sudah diubah beberapa kali pada 13 dan 14 Desember 2026. Dokumen ini harus diperiksa ulang sebelum Phase 3 dimulai dan sebelum rilis.

## 10. Yang wajib dibuktikan di ponsel nyata

Tidak satu pun dari hal berikut boleh dinyatakan berhasil berdasarkan simulasi:

1. Pack berisi stiker buatan aplikasi diterima WhatsApp Android versi 2.26.48.10 ke atas.
2. Stiker bergerak di laci stiker dan di percakapan.
3. Mengetuk stiker memutar suara pilihan pengguna, dan audio asli video tidak terdengar.
4. Stiker bisa dikirim, dan penerima dengan WhatsApp versi yang mendukung bisa memutar suaranya.
5. Perilaku pada WhatsApp versi lama, pada WhatsApp Business, dan saat pack diperbarui.
6. Hal-hal bertanda **belum diketahui** di bagian 8.

Rencana ujinya ada di [TESTING.md](TESTING.md).
