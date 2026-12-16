package com.soundstickermaker.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Runs the app's own file readers over the real test files and compares them with what webpmux and the Ogg page
 * checker reported on the Mac when the files were made. It covers the readers, not WhatsApp.
 */
class FileChecksTest {

    @Test
    fun readsAnimatedWebp() {
        val a1 = FileChecks.webp(Fixtures.bytes("aman/A1.webp"))!!
        assertEquals(512, a1.width)
        assertEquals(512, a1.height)
        assertEquals(45, a1.frames)
        assertEquals(2999, a1.totalMs)
        assertEquals(66, a1.minFrameMs)

        val b1 = FileChecks.webp(Fixtures.bytes("batas/B1.webp"))!!
        assertEquals(99, b1.frames)
        assertEquals(9900, b1.totalMs)
        assertEquals(100, b1.minFrameMs)
    }

    @Test
    fun everyFixtureStickerIsInsideTheLimits() {
        for (name in listOf("aman/A1", "aman/A2", "aman/A3", "batas/B1", "batas/B2", "batas/B3")) {
            val bytes = Fixtures.bytes("$name.webp")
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
        assertEquals(3000L, FileChecks.oggOpusMs(Fixtures.bytes("aman/A1.opus")))
        assertEquals(9900L, FileChecks.oggOpusMs(Fixtures.bytes("batas/B1.opus")))
        for (name in listOf("aman/A1", "aman/A2", "aman/A3", "batas/B1", "batas/B2")) {
            val bytes = Fixtures.bytes("$name.opus")
            assertTrue(name, bytes.size <= Limits.SOUND_MAX_BYTES)
            assertTrue(name, FileChecks.oggOpusMs(bytes)!! <= Limits.SOUND_MAX_MS)
        }
    }

    @Test
    fun readsTrayIcon() {
        assertEquals(96 to 96, FileChecks.png(Fixtures.bytes("aman/tray.png")))
        assertEquals(96 to 96, FileChecks.png(Fixtures.bytes("batas/tray.png")))
    }

    @Test
    fun rejectsFilesOfTheWrongKind() {
        assertNull(FileChecks.webp(Fixtures.bytes("aman/A1.opus")))
        assertNull(FileChecks.oggOpusMs(Fixtures.bytes("aman/A1.webp")))
        assertNull(FileChecks.png(Fixtures.bytes("aman/A1.webp")))
        assertNull(FileChecks.webp(ByteArray(0)))
        assertNull(FileChecks.oggOpusMs(ByteArray(10)))
        // A file cut in half must not be read as valid.
        assertNull(FileChecks.webp(Fixtures.bytes("aman/A1.webp").copyOf(1000)))
    }

    @Test
    fun theWaysTheTestsBreakAFileReallyChangeWhatTheReaderSees() {
        val a1 = Fixtures.bytes("aman/A1.webp")
        val slow = FileChecks.webp(Fixtures.withFirstFrameMs(a1, 8000))!!
        assertEquals(45, slow.frames)
        assertTrue(slow.totalMs > Limits.ANIMATION_MAX_MS)
        assertEquals(5, FileChecks.webp(Fixtures.withFirstFrameMs(a1, 5))!!.minFrameMs)
        assertEquals(480, FileChecks.webp(Fixtures.withCanvasWidth(a1, 480))!!.width)
        assertEquals(512, FileChecks.webp(Fixtures.withCanvasWidth(a1, 480))!!.height)
    }

    @Test
    fun acceptsOnlyNamesThatCannotLeaveTheirFolder() {
        for (good in listOf("pack_mb1k2x9abc", "tray.png", "sticker_1a2b.webp", "A-1_.x.opus", "a", "x".repeat(128), ".hidden")) {
            assertTrue(good, Names.isSafe(good))
        }
        for (bad in listOf("", ".", "..", "a..b", "../x", "a/b", "a\\b", "a b", "é.webp", "a\u0000b", "x".repeat(129), "a:b", "%2e%2e")) {
            assertTrue(bad, !Names.isSafe(bad))
        }
        // pack.json describes a pack; it can be an identifier's spelling but never a pack's file.
        assertTrue(Names.isSafe("pack.json"))
        assertTrue(!Names.isSafeFile("pack.json"))
        assertTrue(Names.isSafeFile("tray.png"))
    }
}
