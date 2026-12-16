package com.soundstickermaker.exportproof

import android.content.Context

/** WhatsApp's limits, copied from its sample app (StickerPackValidator.java as of 14 Dec 2026). */
object Limits {
    const val STICKER_SIDE = 512
    const val ANIMATED_STICKER_MAX_BYTES = 500 * 1024
    const val FRAME_MIN_MS = 8
    const val ANIMATION_MAX_MS = 10_000
    const val SOUND_MAX_BYTES = 256 * 1024
    const val SOUND_MAX_MS = 10_000L
    const val TRAY_MAX_BYTES = 50 * 1024
    const val TRAY_MIN_SIDE = 24
    const val TRAY_MAX_SIDE = 512
    const val STICKERS_MIN = 3
    const val STICKERS_MAX = 30
    const val TEXT_MAX_CHARS = 128
    const val EMOJI_MIN = 1
    const val EMOJI_MAX = 3
}

class WebpInfo(val width: Int, val height: Int, val frames: Int, val totalMs: Int, val minFrameMs: Int)

/** Small readers for the three file types, enough to check them against [Limits]. */
object FileChecks {

    private fun ByteArray.u(i: Int) = this[i].toInt() and 0xFF
    private fun ByteArray.le24(i: Int) = u(i) or (u(i + 1) shl 8) or (u(i + 2) shl 16)
    private fun ByteArray.le32(i: Int) = le24(i).toLong() or (u(i + 3).toLong() shl 24)
    private fun ByteArray.tag(i: Int, s: String) = i + s.length <= size && s.indices.all { this[i + it] == s[it].code.toByte() }

    /** Canvas size, frame count and frame durations of an animated WebP; null when it is not one. */
    fun webp(b: ByteArray): WebpInfo? {
        if (!b.tag(0, "RIFF") || !b.tag(8, "WEBP")) return null
        var width = 0
        var height = 0
        var frames = 0
        var total = 0
        var min = Int.MAX_VALUE
        var i = 12
        while (i + 8 <= b.size) {
            val size = b.le32(i + 4)
            val body = i + 8
            if (body + size > b.size) return null
            if (b.tag(i, "VP8X") && size >= 10) {
                width = b.le24(body + 4) + 1
                height = b.le24(body + 7) + 1
            } else if (b.tag(i, "ANMF") && size >= 16) {
                val duration = b.le24(body + 12)
                frames++
                total += duration
                if (duration < min) min = duration
            }
            i = (body + size + (size and 1)).toInt()
        }
        if (width == 0 || frames == 0) return null
        return WebpInfo(width, height, frames, total, min)
    }

    /**
     * Duration of an Ogg Opus file in milliseconds, the way WhatsApp's validator measures it: the granule position
     * of the last page, less the pre-skip in the OpusHead, at 48 kHz. Null when the file is not Ogg Opus.
     */
    fun oggOpusMs(b: ByteArray): Long? {
        if (b.size < 47 || !b.tag(0, "OggS") || !b.tag(28, "OpusHead")) return null
        val preSkip = b.u(38) or (b.u(39) shl 8)
        var lastGranule = -1L
        var i = 0
        while (i + 27 <= b.size && b.tag(i, "OggS")) {
            val granule = b.le32(i + 6) or (b.le32(i + 10) shl 32)
            val segments = b.u(i + 26)
            if (i + 27 + segments > b.size) break
            var length = 27 + segments
            for (s in 0 until segments) length += b.u(i + 27 + s)
            if (granule >= 0) lastGranule = granule
            i += length
        }
        if (lastGranule < 0) return null
        return (lastGranule - preSkip).coerceAtLeast(0) * 1000 / 48000
    }

    /** Width and height of a PNG, or null. */
    fun png(b: ByteArray): Pair<Int, Int>? {
        if (b.size < 24 || b.u(0) != 0x89 || !b.tag(1, "PNG") || !b.tag(12, "IHDR")) return null
        fun be32(i: Int) = (b.u(i) shl 24) or (b.u(i + 1) shl 16) or (b.u(i + 2) shl 8) or b.u(i + 3)
        return be32(16) to be32(20)
    }
}

/**
 * Reads one pack through the content provider, by the same routes WhatsApp uses, and checks it against [Limits].
 * This only proves the app serves valid files. It says nothing about whether WhatsApp accepts them.
 */
object SelfCheck {

    class StickerFacts(val image: String, val bytes: Int, val info: WebpInfo?, val sound: String?, val soundBytes: Int, val soundMs: Long?)

    class Result(val problems: List<String>, val stickers: List<StickerFacts>)

    fun run(context: Context, pack: Pack): Result = AccessLog.quietly { check(context, pack) }

    private fun check(context: Context, pack: Pack): Result {
        val problems = ArrayList<String>()
        val facts = ArrayList<StickerFacts>()
        val resolver = context.contentResolver
        val id = pack.identifier

        fun bytes(name: String): ByteArray? = try {
            resolver.openInputStream(StickerContentProvider.uri(StickerContentProvider.STICKERS_ASSET, id, name))?.use { it.readBytes() }
        } catch (e: Exception) {
            null
        }

        try {
            resolver.query(StickerContentProvider.uri(StickerContentProvider.METADATA, id), null, null, null, null).use { c ->
                if (c == null || !c.moveToFirst()) {
                    problems += "pack tidak ditemukan lewat penyedia data"
                    return Result(problems, facts)
                }
                fun text(column: String) = c.getString(c.getColumnIndexOrThrow(column)).orEmpty()
                if (text(StickerContentProvider.PACK_IDENTIFIER) != id) problems += "pengenal pack tidak cocok"
                for (column in listOf(StickerContentProvider.PACK_IDENTIFIER, StickerContentProvider.PACK_NAME, StickerContentProvider.PACK_PUBLISHER)) {
                    val value = text(column)
                    if (value.isEmpty() || value.length > Limits.TEXT_MAX_CHARS) problems += "$column kosong atau lebih dari ${Limits.TEXT_MAX_CHARS} huruf"
                }
                if (c.getInt(c.getColumnIndexOrThrow(StickerContentProvider.ANIMATED_STICKER_PACK)) != 1) problems += "pack tidak ditandai bergerak"

                val trayName = text(StickerContentProvider.PACK_ICON)
                val tray = bytes(trayName)
                val traySize = tray?.let { FileChecks.png(it) }
                when {
                    tray == null -> problems += "ikon $trayName tidak bisa dibuka"
                    tray.size > Limits.TRAY_MAX_BYTES -> problems += "ikon $trayName ${tray.size} byte, batas ${Limits.TRAY_MAX_BYTES}"
                    traySize == null -> problems += "ikon $trayName bukan PNG"
                    traySize.first !in Limits.TRAY_MIN_SIDE..Limits.TRAY_MAX_SIDE || traySize.second !in Limits.TRAY_MIN_SIDE..Limits.TRAY_MAX_SIDE ->
                        problems += "ukuran ikon ${traySize.first} x ${traySize.second} di luar batas"
                }
            }

            resolver.query(StickerContentProvider.uri(StickerContentProvider.STICKERS, id), null, null, null, null).use { c ->
                val count = c?.count ?: 0
                if (c == null || count !in Limits.STICKERS_MIN..Limits.STICKERS_MAX) {
                    problems += "jumlah stiker $count, harus ${Limits.STICKERS_MIN} sampai ${Limits.STICKERS_MAX}"
                    return Result(problems, facts)
                }
                while (c.moveToNext()) {
                    val image = c.getString(c.getColumnIndexOrThrow(StickerContentProvider.STICKER_FILE_NAME))
                    val emojis = c.getString(c.getColumnIndexOrThrow(StickerContentProvider.STICKER_EMOJI)).orEmpty().split(',').filter { it.isNotEmpty() }
                    val sound = c.getString(c.getColumnIndexOrThrow(StickerContentProvider.STICKER_SOUND_FILE_NAME))?.takeIf { it.isNotEmpty() }

                    if (emojis.size !in Limits.EMOJI_MIN..Limits.EMOJI_MAX) problems += "$image: jumlah emoji ${emojis.size}"

                    val data = bytes(image)
                    val info = data?.let { FileChecks.webp(it) }
                    when {
                        data == null -> problems += "$image tidak bisa dibuka"
                        data.size > Limits.ANIMATED_STICKER_MAX_BYTES -> problems += "$image ${data.size} byte, batas ${Limits.ANIMATED_STICKER_MAX_BYTES}"
                        info == null -> problems += "$image bukan Animated WebP"
                        else -> {
                            if (info.width != Limits.STICKER_SIDE || info.height != Limits.STICKER_SIDE) problems += "$image berukuran ${info.width} x ${info.height}"
                            if (info.frames <= 1) problems += "$image tidak bergerak"
                            if (info.minFrameMs < Limits.FRAME_MIN_MS) problems += "$image punya gambar ${info.minFrameMs} ms, minimal ${Limits.FRAME_MIN_MS}"
                            if (info.totalMs > Limits.ANIMATION_MAX_MS) problems += "$image ${info.totalMs} ms, batas ${Limits.ANIMATION_MAX_MS}"
                        }
                    }

                    var soundBytes = 0
                    var soundMs: Long? = null
                    if (sound != null) {
                        val audio = bytes(sound)
                        soundBytes = audio?.size ?: 0
                        soundMs = audio?.let { FileChecks.oggOpusMs(it) }
                        when {
                            !sound.endsWith(".opus") || sound.length > Limits.TEXT_MAX_CHARS -> problems += "nama suara $sound tidak sah"
                            audio == null || audio.isEmpty() -> problems += "$sound tidak bisa dibuka"
                            audio.size > Limits.SOUND_MAX_BYTES -> problems += "$sound ${audio.size} byte, batas ${Limits.SOUND_MAX_BYTES}"
                            soundMs == null -> problems += "$sound bukan Ogg Opus"
                            soundMs > Limits.SOUND_MAX_MS -> problems += "$sound $soundMs ms, batas ${Limits.SOUND_MAX_MS}"
                        }
                    }
                    facts += StickerFacts(image, data?.size ?: 0, info, sound, soundBytes, soundMs)
                }
            }
        } catch (e: Exception) {
            problems += "pemeriksaan gagal: ${e.javaClass.simpleName}: ${e.message}"
        }
        return Result(problems, facts)
    }
}
