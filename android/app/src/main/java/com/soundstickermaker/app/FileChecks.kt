package com.soundstickermaker.app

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
