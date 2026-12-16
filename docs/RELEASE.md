# Rilis — Sound Sticker Maker

| | |
|---|---|
| Versi terakhir | 1.0.0, 16 Desember 2026 |
| Website | https://sound-sticker-maker.vercel.app (otomatis dari cabang `main`) |
| Aplikasi Android | File APK di halaman [Releases](https://github.com/ezraanugrah/-Sound-Sticker-Maker-/releases) |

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

### 1.0.1 — disiapkan 16 Desember 2026, belum diterbitkan

Menunggu persetujuan pemilik proyek. APK-nya sudah dibuat dan diuji, tetapi belum diunggah ke halaman Releases.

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
