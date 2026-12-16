package com.soundstickermaker.app

import java.io.File
import java.util.Locale

/**
 * Checks a pack and its files against WhatsApp's [Limits] before WhatsApp ever sees them.
 *
 * Passing here means the files are inside the published limits. It is not WhatsApp's answer: only WhatsApp
 * decides whether it accepts a pack.
 */
object PackChecks {

    /**
     * Every reason [pack] cannot be handed to WhatsApp, as sentences for the user (the app speaks Indonesian);
     * empty when there is none.
     * [file] gives the stored file for a name the pack lists, or null when there is no such file.
     */
    fun problems(pack: Pack, file: (String) -> File?): List<String> {
        val problems = ArrayList<String>()

        if (pack.identifier.isEmpty()) {
            problems += "Paket tidak punya pengenal."
        } else if (!Names.isSafe(pack.identifier)) {
            problems += "Pengenal paket tidak sah: pakai 1 sampai ${Limits.TEXT_MAX_CHARS} huruf, angka, \"_\", \".\" atau \"-\"."
        }
        // Without a usable identifier there is no folder to look in, so nothing else can be checked.
        if (problems.isNotEmpty()) return problems

        text(pack.name, "Nama paket", problems)
        text(pack.publisher, "Nama pembuat", problems)
        text(pack.version, "Versi paket", problems)

        tray(pack.trayFile, file, problems)

        val count = pack.stickers.size
        if (count !in Limits.STICKERS_MIN..Limits.STICKERS_MAX) {
            problems += "Paket berisi $count stiker; WhatsApp butuh ${Limits.STICKERS_MIN} sampai ${Limits.STICKERS_MAX}."
        }
        pack.stickers.forEachIndexed { index, sticker -> sticker(index + 1, sticker, file, problems) }
        return problems
    }

    private fun text(value: String, what: String, problems: MutableList<String>) {
        if (value.isBlank()) {
            problems += "$what kosong."
        } else if (value.length > Limits.TEXT_MAX_CHARS) {
            problems += "$what berisi ${value.length} karakter; WhatsApp membolehkan paling banyak ${Limits.TEXT_MAX_CHARS}."
        }
    }

    private fun tray(name: String, file: (String) -> File?, problems: MutableList<String>) {
        val what = "Ikon paket"
        val bytes = read(name, Limits.TRAY_MAX_BYTES, what, file, problems) ?: return
        val size = FileChecks.png(bytes)
        if (size == null) {
            problems += "$what bukan gambar PNG."
        } else if (size.first !in Limits.TRAY_MIN_SIDE..Limits.TRAY_MAX_SIDE || size.second !in Limits.TRAY_MIN_SIDE..Limits.TRAY_MAX_SIDE) {
            problems += "$what berukuran ${size.first} x ${size.second} piksel; tiap sisi harus " +
                "${Limits.TRAY_MIN_SIDE} sampai ${Limits.TRAY_MAX_SIDE} piksel."
        }
    }

    private fun sticker(number: Int, sticker: Sticker, file: (String) -> File?, problems: MutableList<String>) {
        val what = if (sticker.accessibilityText.isBlank()) "Stiker $number" else "Stiker $number (\"${sticker.accessibilityText}\")"

        val emojis = sticker.emojis
        if (emojis.size !in Limits.EMOJI_MIN..Limits.EMOJI_MAX) {
            problems += "$what punya ${emojis.size} emoji; WhatsApp butuh ${Limits.EMOJI_MIN} sampai ${Limits.EMOJI_MAX}."
        } else if (emojis.any { it.isBlank() || it.contains(',') }) {
            // The provider hands emojis to WhatsApp as one comma-separated list.
            problems += "$what punya emoji yang kosong atau berisi koma."
        }

        val image = read(sticker.imageFile, Limits.ANIMATED_STICKER_MAX_BYTES, what, file, problems)
        if (image != null) {
            val info = FileChecks.webp(image)
            if (info == null) {
                problems += "$what bukan gambar WebP bergerak."
            } else {
                if (info.width != Limits.STICKER_SIDE || info.height != Limits.STICKER_SIDE) {
                    problems += "$what berukuran ${info.width} x ${info.height} piksel; harus tepat " +
                        "${Limits.STICKER_SIDE} x ${Limits.STICKER_SIDE}."
                }
                if (info.frames <= 1) {
                    problems += "$what tidak bergerak: hanya berisi satu gambar."
                }
                if (info.minFrameMs < Limits.FRAME_MIN_MS) {
                    problems += "$what punya gambar yang tampil ${info.minFrameMs} ms; tiap gambar harus tampil paling singkat ${Limits.FRAME_MIN_MS} ms."
                }
                if (info.totalMs > Limits.ANIMATION_MAX_MS) {
                    problems += "$what berdurasi ${seconds(info.totalMs.toLong())} detik; WhatsApp membolehkan paling lama " +
                        "${seconds(Limits.ANIMATION_MAX_MS.toLong())} detik."
                }
            }
        }

        val soundName = sticker.soundFile ?: return
        val soundWhat = "Suara ${what.replaceFirstChar { it.lowercase(Locale.US) }}"
        if (!soundName.endsWith(".opus")) {
            problems += "$soundWhat harus berupa file yang namanya berakhiran \".opus\"."
            return
        }
        val sound = read(soundName, Limits.SOUND_MAX_BYTES, soundWhat, file, problems) ?: return
        val ms = FileChecks.oggOpusMs(sound)
        if (ms == null) {
            problems += "$soundWhat bukan suara Ogg Opus."
        } else if (ms > Limits.SOUND_MAX_MS) {
            problems += "$soundWhat berdurasi ${seconds(ms)} detik; WhatsApp membolehkan paling lama ${seconds(Limits.SOUND_MAX_MS)} detik."
        }
    }

    /** The bytes of a listed file, or null after noting why it cannot be used. Never reads a file that is too big. */
    private fun read(name: String, maxBytes: Int, what: String, file: (String) -> File?, problems: MutableList<String>): ByteArray? {
        if (!Names.isSafeFile(name)) {
            problems += "$what tidak punya nama file yang bisa dipakai."
            return null
        }
        val stored = file(name)
        if (stored == null || !stored.isFile) {
            problems += "$what belum diterima aplikasi (file $name)."
            return null
        }
        val length = stored.length()
        if (length > maxBytes) {
            problems += "$what berukuran ${kilobytes(length)} KB; WhatsApp membolehkan paling besar ${maxBytes / 1024} KB."
            return null
        }
        return stored.readBytes()
    }

    /** Rounded up, so a file one byte over a limit never reads as being exactly on it. */
    private fun kilobytes(bytes: Long) = (bytes + 1023) / 1024

    /** To the millisecond, so 10,004 seconds never reads as the 10 it is being compared with. Decimal comma, as in Indonesian. */
    private fun seconds(ms: Long): String =
        String.format(Locale.US, "%d,%03d", ms / 1000, ms % 1000).trimEnd('0').trimEnd(',')
}
