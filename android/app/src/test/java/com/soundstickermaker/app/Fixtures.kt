package com.soundstickermaker.app

import org.json.JSONArray
import org.json.JSONObject

/**
 * Real Animated WebP, Ogg Opus and PNG files that satisfy WhatsApp's limits (src/test/resources/packs, copied from
 * spike/export-proof), and ways to break them on purpose.
 */
object Fixtures {

    fun bytes(path: String): ByteArray =
        requireNotNull(Fixtures::class.java.getResourceAsStream("/packs/$path")) { "no fixture $path" }.use { it.readBytes() }

    /** The request the web editor sends to `syncPack`, in the shape of lib/bridge.ts. */
    fun packJson(
        identifier: String,
        stickers: List<JSONObject>,
        name: String = "My Sound Stickers",
        publisher: String = "Me",
        version: String = "1",
        trayFile: String = "tray.png",
    ): JSONObject = JSONObject()
        .put("identifier", identifier)
        .put("name", name)
        .put("publisher", publisher)
        .put("version", version)
        .put("trayFile", trayFile)
        .put("stickers", JSONArray(stickers))

    fun stickerJson(
        imageFile: String,
        soundFile: String?,
        emojis: List<String> = listOf("🔊"),
        accessibilityText: String = imageFile.substringBefore('.'),
    ): JSONObject = JSONObject()
        .put("imageFile", imageFile)
        .put("soundFile", soundFile ?: JSONObject.NULL)
        .put("emojis", JSONArray(emojis))
        .put("accessibilityText", accessibilityText)

    private fun ByteArray.le32(i: Int) =
        (this[i].toInt() and 0xFF) or ((this[i + 1].toInt() and 0xFF) shl 8) or ((this[i + 2].toInt() and 0xFF) shl 16) or ((this[i + 3].toInt() and 0xFF) shl 24)

    private fun ByteArray.tag(i: Int, s: String) = s.indices.all { this[i + it] == s[it].code.toByte() }

    private fun ByteArray.putLe24(i: Int, value: Int) {
        this[i] = value.toByte()
        this[i + 1] = (value shr 8).toByte()
        this[i + 2] = (value shr 16).toByte()
    }

    /** Offset of the body of the first chunk called [name] in a WebP file. */
    private fun chunk(webp: ByteArray, name: String): Int {
        var i = 12
        while (i + 8 <= webp.size) {
            if (webp.tag(i, name)) return i + 8
            val size = webp.le32(i + 4)
            i += 8 + size + (size and 1)
        }
        error("no $name chunk")
    }

    /** The same animation with its first frame shown for [ms] milliseconds. */
    fun withFirstFrameMs(webp: ByteArray, ms: Int): ByteArray = webp.copyOf().also { it.putLe24(chunk(it, "ANMF") + 12, ms) }

    /** The same animation claiming a canvas [width] pixels wide. */
    fun withCanvasWidth(webp: ByteArray, width: Int): ByteArray = webp.copyOf().also { it.putLe24(chunk(it, "VP8X") + 4, width - 1) }

    /** The same file made [bytes] long by adding padding at the end. */
    fun paddedTo(file: ByteArray, bytes: Int): ByteArray = file.copyOf(bytes)

    /** The same Ogg Opus file with its last page saying the sound ends after [ms] milliseconds. */
    fun withOpusDurationMs(opus: ByteArray, ms: Long): ByteArray {
        val out = opus.copyOf()
        val preSkip = (out[38].toInt() and 0xFF) or ((out[39].toInt() and 0xFF) shl 8)
        var i = 0
        var last = -1
        while (i + 27 <= out.size && out.tag(i, "OggS")) {
            val segments = out[i + 26].toInt() and 0xFF
            var length = 27 + segments
            for (s in 0 until segments) length += out[i + 27 + s].toInt() and 0xFF
            last = i
            i += length
        }
        check(last >= 0) { "not an Ogg file" }
        val granule = preSkip + ms * 48
        for (b in 0 until 8) out[last + 6 + b] = (granule shr (8 * b)).toByte()
        return out
    }
}
