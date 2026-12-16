package com.soundstickermaker.app

import android.app.Application
import android.os.Build
import android.provider.MediaStore
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.util.ReflectionHelpers
import java.io.ByteArrayOutputStream

/**
 * Saving to the Downloads folder. The phone's media store is simulated, so this checks what the app asks for,
 * not that a file appears in a real Downloads folder.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class DownloadsTest {

    private val app: Application get() = RuntimeEnvironment.getApplication()

    @Test
    fun savesIntoTheAppsFolderInDownloads() {
        val bytes = Fixtures.bytes("aman/A1.webp")
        val written = ByteArrayOutputStream()
        // The simulated media store numbers new rows from 1.
        val row = MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY).buildUpon().appendPath("1").build()
        shadowOf(app.contentResolver).registerOutputStream(row, written)

        val result = Downloads.save(app, "Happy cat.webp", "image/webp", bytes)

        assertTrue(result.reason, result.saved)
        assertNull(result.reason)
        val insert = shadowOf(app.contentResolver).insertStatements.single()
        assertEquals(MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), insert.uri)
        assertEquals("Happy cat.webp", insert.contentValues.getAsString(MediaStore.Downloads.DISPLAY_NAME))
        assertEquals("image/webp", insert.contentValues.getAsString(MediaStore.Downloads.MIME_TYPE))
        assertEquals("Download/Sound Sticker Maker", insert.contentValues.getAsString(MediaStore.Downloads.RELATIVE_PATH))
        assertArrayEquals(bytes, written.toByteArray())
        // The file is marked finished once every byte is written.
        val update = shadowOf(app.contentResolver).updateStatements.single()
        assertEquals(row, update.uri)
        assertEquals(0, update.contentValues.getAsInteger(MediaStore.Downloads.IS_PENDING))
    }

    @Test
    fun saysWhyOnAndroidBeforeTen() {
        val real = Build.VERSION.SDK_INT
        ReflectionHelpers.setStaticField(Build.VERSION::class.java, "SDK_INT", Build.VERSION_CODES.P)
        try {
            val result = Downloads.save(app, "a.webp", "image/webp", ByteArray(3))
            assertFalse(result.saved)
            assertEquals("Menyimpan ke folder Download butuh Android 10 atau lebih baru.", result.reason)
            assertTrue(shadowOf(app.contentResolver).insertStatements.isEmpty())
        } finally {
            ReflectionHelpers.setStaticField(Build.VERSION::class.java, "SDK_INT", real)
        }
    }

    @Test
    fun fileNamesCannotCarryFolders() {
        assertEquals("Happy cat.webp", Downloads.fileName("Happy cat.webp"))
        assertEquals("_.._etc_passwd", Downloads.fileName("../../etc/passwd"))
        assertFalse(Downloads.fileName("../../etc/passwd").contains('/'))
        assertFalse(Downloads.fileName("a\\b:c*d?.webp").any { it in "\\:*?" })
        assertFalse(Downloads.fileName("..hidden").startsWith("."))
        assertEquals("sound-sticker", Downloads.fileName(""))
        assertEquals("sound-sticker", Downloads.fileName("   "))
        val long = Downloads.fileName("x".repeat(300) + ".webp")
        assertEquals(120, long.length)
        assertTrue(long.endsWith(".webp"))
    }
}
