# Aplikasi uji ekspor (Phase 1b)

Aplikasi Android kecil dan **sekali pakai**. Tugasnya satu: membuktikan di ponsel nyata bahwa WhatsApp menerima stiker bergerak bersuara dari aplikasi kita lewat mekanisme resmi, dan memutar suaranya.

Ini bukan produk. Tidak ada editor, tidak ada unggah file. Setelah Phase 1b selesai, folder ini dibuang; hanya bagian penyedia data stiker yang dipakai ulang.

## Isinya

| Bagian | Fungsi |
|---|---|
| `StickerContentProvider.kt` | Penyedia data yang dibaca WhatsApp. Rute, nama kolom, dan jenis file mengikuti kode contoh resmi WhatsApp, termasuk kolom `sticker_sound_file_name` |
| `PackStore.kt` | Menyalin file uji ke penyimpanan pribadi aplikasi dan menyajikannya dari sana, seperti aplikasi sebenarnya nanti |
| `WhatsApp.kt` | Memeriksa WhatsApp yang terpasang dan versinya, meminta WhatsApp menambahkan pack, bertanya apakah pack sudah ada |
| `AccessLog.kt` | Mencatat setiap daftar dan file yang diambil WhatsApp, sehingga terlihat apakah file suara benar-benar diambil |
| `FileChecks.kt` | Memeriksa file terhadap batas resmi lewat rute yang sama dengan WhatsApp |
| `MainActivity.kt` | Satu layar: status WhatsApp, tiga pack uji, tombol tambah, jawaban WhatsApp apa adanya, catatan akses |
| `make-assets.sh` | Membuat stiker dan suara uji |

Aplikasi ini **tidak meminta izin apa pun**, termasuk internet.

## Tiga pack uji

Semua gambar dan suara dibuat sendiri oleh `make-assets.sh` (gambar digambar ffmpeg, suara dari suara sintetis macOS), jadi tidak ada video atau musik milik orang lain.

Setiap stiker dibuat dari **video sumber yang punya audio sendiri** berbunyi "Ini suara asli video. Kalau terdengar di WhatsApp, berarti gagal." Gambarnya diambil tanpa audio itu, lalu suara pilihan dipasang sebagai file terpisah. Suara pilihan berbunyi "Suara pilihan A satu" dan seterusnya, dengan bunyi bip setiap detik. Angka kuning di stiker naik setiap detik, sehingga terlihat apakah suara dan gambar seirama.

| Pack | Isi | Yang diuji |
|---|---|---|
| **SSM Uji Aman** | A1, A2, A3: gambar 3 detik, suara 3 detik | Jalur dasar, jauh di bawah semua batas |
| **SSM Uji Batas** | B1: gambar dan suara 9,9 detik. B2: gambar 2 detik, suara 9,9 detik. B3: tanpa suara | Durasi mendekati batas, suara lebih panjang dari gambar, campuran bersuara dan tidak |
| **SSM Uji Tanpa Suara** | Gambar A1, A2, A3 tanpa suara | Pembanding. Bila ini diterima tetapi Uji Aman ditolak, penyebabnya ada pada suara |

Ukuran file sudah diperiksa di Mac dengan alat resmi WebP dan pemeriksa Ogg: semua 512 × 512, bergerak, di bawah 500 KB; semua suara mono 48 kHz, tanpa celah cap waktu, paling panjang 9,9 detik.

## Membangun APK

Butuh JDK 21 dan Android SDK (platform 36).

```bash
./gradlew assembleDebug
```

Hasilnya `app/build/outputs/apk/debug/app-debug.apk`. File APK tidak disimpan di repository.

Menjalankan uji otomatis:

```bash
./gradlew testDebugUnitTest
```

Membuat ulang file uji (butuh macOS, ffmpeg dengan libwebp dan libopus, serta webpmux):

```bash
./make-assets.sh
```

## Cara menguji di ponsel

Langkah lengkap dan formulir hasilnya ada di [docs/TESTING.md](../../docs/TESTING.md), bagian "Uji Phase 1b".

Ringkasnya:

1. Perbarui WhatsApp ke versi terbaru (minimal 2.26.48.10).
2. Pasang APK uji, buka aplikasi **Uji Stiker Suara**.
3. Tekan **Tambahkan ke WhatsApp** pada pack SSM Uji Aman, lalu setujui di WhatsApp.
4. Di WhatsApp, buka chat, buka panel stiker, cari pack itu. Periksa: stiker bergerak, suara pilihan terdengar saat diketuk, suara asli video tidak terdengar.
5. Kirim satu stiker ke kontak lain dan minta ia mengetuknya.
6. Ulangi untuk dua pack lainnya.
7. Kembali ke aplikasi uji, tekan **Salin laporan**, lalu kirim laporannya.

## Yang sudah dan belum terbukti

| Hal | Status |
|---|---|
| Aplikasi ter-build, tanpa izin apa pun | Sudah diperiksa di Mac |
| File uji sesuai batas resmi | Sudah diperiksa di Mac dengan `webpinfo`, `webpmux`, dan pemeriksa halaman Ogg |
| Penyedia data, pemeriksa file, dan layar berjalan benar di Android tiruan | 15 uji otomatis lolos (`./gradlew testDebugUnitTest`) |
| Aplikasi dibuka di Android sungguhan | **Belum.** Emulator di Mac ini tidak mau menyala |
| WhatsApp menerima pack dan memutar suaranya | **Belum. Hanya bisa dibuktikan di ponsel nyata** |

Uji otomatis memakai jawaban WhatsApp karangan untuk memeriksa bahwa aplikasi menampilkannya apa adanya. Itu bukan bukti dari WhatsApp.
