package com.soundstickermaker.app

import android.app.Activity
import android.app.Application
import android.content.ContentProvider
import android.content.ContentValues
import android.content.pm.ApplicationInfo
import android.content.pm.PackageInfo
import android.content.pm.ProviderInfo
import android.database.Cursor
import android.database.MatrixCursor
import android.net.Uri
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config

/**
 * How the app talks to WhatsApp. WhatsApp itself is not here: where a test needs an answer from WhatsApp it invents
 * one, to check that the app passes it on faithfully.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class WhatsAppTest {

    private val app: Application get() = RuntimeEnvironment.getApplication()

    private fun installFakeWhatsApp(pkg: String, version: String, enabled: Boolean = true) {
        shadowOf(app.packageManager).installPackage(PackageInfo().apply {
            packageName = pkg
            versionName = version
            applicationInfo = ApplicationInfo().apply { packageName = pkg; this.enabled = enabled }
        })
    }

    @Test
    fun comparesWhatsAppVersions() {
        assertEquals(listOf(2, 26, 48, 10), WhatsApp.MINIMUM_VERSION)
        assertTrue(WhatsApp.isNewEnough("2.26.48.10"))
        assertTrue(WhatsApp.isNewEnough("2.26.48.74"))
        assertTrue(WhatsApp.isNewEnough("2.26.49.1"))
        assertTrue(WhatsApp.isNewEnough("2.27.1.3"))
        assertTrue(WhatsApp.isNewEnough("3.0"))
        assertTrue(WhatsApp.isNewEnough("2.26.48.10-beta"))
        assertFalse(WhatsApp.isNewEnough("2.26.48.9"))
        assertFalse(WhatsApp.isNewEnough("2.26.47.99"))
        assertFalse(WhatsApp.isNewEnough("2.25.99.99"))
        assertFalse(WhatsApp.isNewEnough("2.26.48"))
        assertFalse(WhatsApp.isNewEnough("1.99.99.99"))
        assertFalse(WhatsApp.isNewEnough(null))
        assertFalse(WhatsApp.isNewEnough(""))
        assertFalse(WhatsApp.isNewEnough("not a version"))
    }

    @Test
    fun reportsWhichWhatsAppsAreInstalled() {
        assertEquals(listOf("com.whatsapp", "com.whatsapp.w4b"), WhatsApp.PACKAGES)
        assertEquals("WhatsApp", WhatsApp.label("com.whatsapp"))
        assertEquals("WhatsApp Business", WhatsApp.label("com.whatsapp.w4b"))

        val none = WhatsApp.info(app, "com.whatsapp")
        assertFalse(none.installed)
        assertNull(none.version)
        assertFalse(none.newEnough)

        installFakeWhatsApp("com.whatsapp", "2.26.40.5")
        val old = WhatsApp.info(app, "com.whatsapp")
        assertTrue(old.installed)
        assertEquals("2.26.40.5", old.version)
        assertFalse(old.newEnough)

        installFakeWhatsApp("com.whatsapp.w4b", "2.26.48.74")
        val business = WhatsApp.info(app, "com.whatsapp.w4b")
        assertTrue(business.installed)
        assertEquals("2.26.48.74", business.version)
        assertTrue(business.newEnough)

        // A WhatsApp the user has disabled cannot take a pack: it counts as not installed.
        installFakeWhatsApp("com.whatsapp", "2.26.48.74", enabled = false)
        assertFalse(WhatsApp.info(app, "com.whatsapp").installed)
    }

    @Test
    fun addRequestIsTheOfficialIntent() {
        val intent = WhatsApp.addPackIntent("pack_one", "My Sound Stickers", StickerContentProvider.authority(app), "com.whatsapp.w4b")
        assertEquals("com.whatsapp.intent.action.ENABLE_STICKER_PACK", intent.action)
        assertEquals("com.whatsapp.w4b", intent.`package`)
        assertEquals(setOf("sticker_pack_id", "sticker_pack_authority", "sticker_pack_name"), intent.extras!!.keySet())
        assertEquals("pack_one", intent.getStringExtra("sticker_pack_id"))
        assertEquals("com.soundstickermaker.app.stickercontentprovider", intent.getStringExtra("sticker_pack_authority"))
        assertEquals("My Sound Stickers", intent.getStringExtra("sticker_pack_name"))
        assertEquals("validation_error", WhatsApp.EXTRA_VALIDATION_ERROR)
    }

    @Test
    fun onlyResultOkEverMeansAdded() {
        val added = WhatsApp.addResult(Activity.RESULT_OK, null)
        assertEquals("added", added.status)
        assertNull(added.error)

        // An invented refusal: the reason must come through word for word.
        val reason = "  Sticker pack is not valid: sound file too long.\nSee logcat  "
        val rejected = WhatsApp.addResult(Activity.RESULT_CANCELED, reason)
        assertEquals("rejected", rejected.status)
        assertEquals(reason, rejected.error)

        val cancelled = WhatsApp.addResult(Activity.RESULT_CANCELED, null)
        assertEquals("cancelled", cancelled.status)
        assertNull(cancelled.error)

        // Any other result code is never "added", with or without a reason.
        for (code in listOf(Activity.RESULT_FIRST_USER, 2, 42, -2, Int.MIN_VALUE, Int.MAX_VALUE)) {
            assertEquals("cancelled", WhatsApp.addResult(code, null).status)
            assertEquals("rejected", WhatsApp.addResult(code, "no").status)
            assertEquals("no", WhatsApp.addResult(code, "no").error)
        }

        val unavailable = WhatsApp.unavailable()
        assertEquals("unavailable", unavailable.status)
        assertNull(unavailable.error)
    }

    /** Stands in for WhatsApp's own "is this pack added" provider and answers what the test tells it to. */
    class FakeWhitelist : ContentProvider() {
        companion object {
            var answer: Int? = 1
            var asked: Uri? = null
        }

        override fun onCreate() = true

        override fun query(uri: Uri, projection: Array<out String>?, selection: String?, selectionArgs: Array<out String>?, sortOrder: String?): Cursor {
            asked = uri
            return MatrixCursor(arrayOf("result")).apply { answer?.let { addRow(arrayOf<Any>(it)) } }
        }

        override fun getType(uri: Uri): String? = null
        override fun insert(uri: Uri, values: ContentValues?): Uri? = null
        override fun delete(uri: Uri, selection: String?, selectionArgs: Array<out String>?) = 0
        override fun update(uri: Uri, values: ContentValues?, selection: String?, selectionArgs: Array<out String>?) = 0
    }

    @Test
    fun askingWhetherAPackIsAddedGivesYesNoOrNoAnswer() {
        // No WhatsApp provider to ask: that is "no answer", never "no".
        assertNull(WhatsApp.isPackAdded(app, "com.whatsapp", "pack_one"))

        val info = ProviderInfo().apply {
            authority = "com.whatsapp.provider.sticker_whitelist_check"
            packageName = "com.whatsapp"
            name = FakeWhitelist::class.java.name
        }
        installFakeWhatsApp("com.whatsapp", "2.26.48.74")
        shadowOf(app.packageManager).addOrUpdateProvider(info)
        Robolectric.buildContentProvider(FakeWhitelist::class.java).create(info)

        FakeWhitelist.answer = 1
        assertEquals(true, WhatsApp.isPackAdded(app, "com.whatsapp", "pack_one"))
        val asked = FakeWhitelist.asked!!
        assertEquals("/is_whitelisted", asked.path)
        assertEquals("com.soundstickermaker.app.stickercontentprovider", asked.getQueryParameter("authority"))
        assertEquals("pack_one", asked.getQueryParameter("identifier"))

        FakeWhitelist.answer = 0
        assertEquals(false, WhatsApp.isPackAdded(app, "com.whatsapp", "pack_one"))

        FakeWhitelist.answer = null
        assertNull(WhatsApp.isPackAdded(app, "com.whatsapp", "pack_one"))

        // WhatsApp Business was never registered here: still no answer.
        assertNull(WhatsApp.isPackAdded(app, "com.whatsapp.w4b", "pack_one"))
    }
}
