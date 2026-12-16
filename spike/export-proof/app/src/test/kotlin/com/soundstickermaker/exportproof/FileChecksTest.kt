package com.soundstickermaker.exportproof

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/**
 * Runs the app's own file readers over the real test files and compares them with what webpmux and the Ogg page
 * checker reported on the Mac. It covers the readers, not WhatsApp.
 */
class FileChecksTest {

    private fun asset(path: String) = File("src/main/assets/packs/$path").readBytes()

    @Test
    fun readsAnimatedWebp() {
        val a1 = FileChecks.webp(asset("aman/A1.webp"))!!
        assertEquals(512, a1.width)
        assertEquals(512, a1.height)
        assertEquals(45, a1.frames)
        assertEquals(2999, a1.totalMs)
        assertEquals(66, a1.minFrameMs)

        val b1 = FileChecks.webp(asset("batas/B1.webp"))!!
        assertEquals(99, b1.frames)
        assertEquals(9900, b1.totalMs)
        assertEquals(100, b1.minFrameMs)
    }

    @Test
    fun everyStickerIsInsideTheLimits() {
        for (name in listOf("aman/A1", "aman/A2", "aman/A3", "batas/B1", "batas/B2", "batas/B3")) {
            val bytes = asset("$name.webp")
            val info = FileChecks.webp(bytes)
            assertNotNull(name, info)
            assertTrue(name, bytes.size <= Limits.ANIMATED_STICKER_MAX_BYTES)
            assertEquals(name, Limits.STICKER_SIDE, info!!.width)
            assertEquals(name, Limits.STICKER_SIDE, info.height)
            assertTrue(name, info.frames > 1)
            assertTrue(name, info.minFrameMs >= Limits.FRAME_MIN_MS)
            assertTrue(name, info.totalMs <= Limits.ANIMATION_MAX_MS)
        }
    }

    @Test
    fun readsOggOpusDuration() {
        assertEquals(3000L, FileChecks.oggOpusMs(asset("aman/A1.opus")))
        assertEquals(9900L, FileChecks.oggOpusMs(asset("batas/B1.opus")))
        for (name in listOf("aman/A1", "aman/A2", "aman/A3", "batas/B1", "batas/B2")) {
            val bytes = asset("$name.opus")
            assertTrue(name, bytes.size <= Limits.SOUND_MAX_BYTES)
            assertTrue(name, FileChecks.oggOpusMs(bytes)!! <= Limits.SOUND_MAX_MS)
        }
    }

    @Test
    fun readsTrayIcon() {
        assertEquals(96 to 96, FileChecks.png(asset("aman/tray.png")))
        assertEquals(96 to 96, FileChecks.png(asset("batas/tray.png")))
    }

    @Test
    fun rejectsFilesOfTheWrongKind() {
        assertNull(FileChecks.webp(asset("aman/A1.opus")))
        assertNull(FileChecks.oggOpusMs(asset("aman/A1.webp")))
        assertNull(FileChecks.png(asset("aman/A1.webp")))
        assertNull(FileChecks.webp(ByteArray(0)))
        assertNull(FileChecks.oggOpusMs(ByteArray(10)))
        // A file cut in half must not be read as valid.
        val cut = asset("aman/A1.webp").copyOf(1000)
        assertNull(FileChecks.webp(cut))
    }

    @Test
    fun comparesWhatsAppVersions() {
        assertTrue(WhatsApp.isNewEnough("2.26.48.10"))
        assertTrue(WhatsApp.isNewEnough("2.26.48.74"))
        assertTrue(WhatsApp.isNewEnough("2.26.49.1"))
        assertTrue(WhatsApp.isNewEnough("2.27.1.3"))
        assertTrue(WhatsApp.isNewEnough("3.0"))
        assertFalse(WhatsApp.isNewEnough("2.26.48.9"))
        assertFalse(WhatsApp.isNewEnough("2.26.47.99"))
        assertFalse(WhatsApp.isNewEnough("2.25.99.99"))
        assertFalse(WhatsApp.isNewEnough("2.26.48"))
        assertFalse(WhatsApp.isNewEnough(null))
        assertFalse(WhatsApp.isNewEnough(""))
    }
}
