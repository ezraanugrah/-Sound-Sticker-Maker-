package com.soundstickermaker.exportproof

import android.app.Activity
import android.app.Application
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageInfo
import android.os.Looper
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.TextView
import org.junit.Assert.assertArrayEquals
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
import java.io.File

/**
 * Runs the app's own side on a simulated Android (Robolectric): the provider routes, the file check and the screen.
 *
 * WhatsApp is NOT involved. Where a test needs an answer from WhatsApp it invents one, to check that the app shows
 * it faithfully. Nothing here is evidence that WhatsApp accepts a pack.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class AppFlowTest {

    private val app: Application get() = RuntimeEnvironment.getApplication()

    private fun source(path: String) = File("src/main/assets/packs/$path").readBytes()

    private fun served(pack: String, name: String): ByteArray? = try {
        app.contentResolver.openInputStream(StickerContentProvider.uri("stickers_asset", pack, name))?.use { it.readBytes() }
    } catch (e: Exception) {
        null
    }

    @Test
    fun providerListsThePacksWithTheOfficialColumns() {
        app.contentResolver.query(StickerContentProvider.uri("metadata"), null, null, null, null)!!.use { c ->
            assertEquals(3, c.count)
            assertArrayEquals(
                arrayOf(
                    "sticker_pack_identifier", "sticker_pack_name", "sticker_pack_publisher", "sticker_pack_icon",
                    "android_play_store_link", "ios_app_download_link", "sticker_pack_publisher_email",
                    "sticker_pack_publisher_website", "sticker_pack_privacy_policy_website",
                    "sticker_pack_license_agreement_website", "image_data_version", "whatsapp_will_not_cache_stickers",
                    "animated_sticker_pack",
                ),
                c.columnNames,
            )
        }
        app.contentResolver.query(StickerContentProvider.uri("metadata", "uji_batas"), null, null, null, null)!!.use { c ->
            assertEquals(1, c.count)
            c.moveToFirst()
            assertEquals("uji_batas", c.getString(c.getColumnIndexOrThrow("sticker_pack_identifier")))
            assertEquals("SSM Uji Batas", c.getString(c.getColumnIndexOrThrow("sticker_pack_name")))
            assertEquals("tray.png", c.getString(c.getColumnIndexOrThrow("sticker_pack_icon")))
            assertEquals(1, c.getInt(c.getColumnIndexOrThrow("animated_sticker_pack")))
        }
        app.contentResolver.query(StickerContentProvider.uri("metadata", "tidak_ada"), null, null, null, null)!!.use { c ->
            assertEquals(0, c.count)
        }
    }

    @Test
    fun providerListsStickersWithTheirSoundColumn() {
        app.contentResolver.query(StickerContentProvider.uri("stickers", "uji_batas"), null, null, null, null)!!.use { c ->
            assertArrayEquals(
                arrayOf("sticker_file_name", "sticker_emoji", "sticker_accessibility_text", "sticker_sound_file_name"),
                c.columnNames,
            )
            val rows = ArrayList<Pair<String, String?>>()
            while (c.moveToNext()) rows += c.getString(0) to c.getString(3)
            assertEquals(listOf("B1.webp" to "B1.opus", "B2.webp" to "B2.opus", "B3.webp" to null), rows)
        }
        app.contentResolver.query(StickerContentProvider.uri("stickers", "uji_kontrol"), null, null, null, null)!!.use { c ->
            assertEquals(3, c.count)
            while (c.moveToNext()) assertNull(c.getString(3))
        }
    }

    @Test
    fun providerServesTheExactFilesFromAppStorage() {
        assertArrayEquals(source("aman/A1.webp"), served("uji_aman", "A1.webp"))
        assertArrayEquals(source("aman/A1.opus"), served("uji_aman", "A1.opus"))
        assertArrayEquals(source("aman/tray.png"), served("uji_aman", "tray.png"))
        assertArrayEquals(source("batas/B1.webp"), served("uji_batas", "B1.webp"))
        assertArrayEquals(source("batas/B2.opus"), served("uji_batas", "B2.opus"))
        // The files really are in the app's private storage, not read from the APK.
        assertTrue(File(app.filesDir, "packs/uji_aman/A1.opus").isFile)

        assertEquals("image/webp", app.contentResolver.getType(StickerContentProvider.uri("stickers_asset", "uji_aman", "A1.webp")))
        assertEquals("audio/ogg", app.contentResolver.getType(StickerContentProvider.uri("stickers_asset", "uji_aman", "A1.opus")))
        assertEquals("image/png", app.contentResolver.getType(StickerContentProvider.uri("stickers_asset", "uji_aman", "tray.png")))
    }

    @Test
    fun providerRefusesFilesThePackDoesNotList() {
        // A sound that exists for another pack but is not listed in this one.
        assertNull(served("uji_kontrol", "A1.opus"))
        assertNull(served("uji_aman", "B1.webp"))
        assertNull(served("uji_aman", ".installed"))
        assertNull(served("uji_aman", "../uji_batas/B1.webp"))
        assertNull(served("tidak_ada", "A1.webp"))
        assertNull(served("..", "access.log"))
    }

    @Test
    fun fileCheckPassesForEveryPackThroughTheProvider() {
        for (pack in PackStore.packs(app)) {
            val result = SelfCheck.run(app, pack)
            assertEquals(pack.identifier, emptyList<String>(), result.problems)
            assertEquals(pack.identifier, 3, result.stickers.size)
        }
        val batas = SelfCheck.run(app, PackStore.packs(app).first { it.identifier == "uji_batas" })
        assertEquals(listOf(9900L, 9900L, null), batas.stickers.map { it.soundMs })
    }

    @Test
    fun accessLogKeepsOtherAppsAndSkipsTheAppItself() {
        AccessLog.clear(app)
        AccessLog.add(app, app.packageName, "baca daftar  /metadata")
        assertEquals("", AccessLog.read(app))
        // The app's own file check reads everything through the provider and must leave no trace.
        for (pack in PackStore.packs(app)) SelfCheck.run(app, pack)
        assertEquals("", AccessLog.read(app))
        // Reads through the content resolver from inside the app carry the app's own package name: not recorded either.
        served("uji_aman", "A1.opus")
        assertEquals("", AccessLog.read(app))
        // A read that does not come from the app itself is recorded, sound files and refusals included. The provider
        // is called directly here, so there is no caller name; on a phone the caller would be WhatsApp.
        val provider = app.contentResolver.acquireContentProviderClient(StickerContentProvider.AUTHORITY)!!.localContentProvider!!
        provider.openFile(StickerContentProvider.uri("stickers_asset", "uji_aman", "A1.opus"), "r")!!.close()
        assertTrue(AccessLog.read(app), AccessLog.read(app).contains("buka file    /stickers_asset/uji_aman/A1.opus  (10765 byte)"))
        assertNull(provider.openFile(StickerContentProvider.uri("stickers_asset", "uji_kontrol", "A1.opus"), "r"))
        assertTrue(AccessLog.read(app), AccessLog.read(app).contains("/stickers_asset/uji_kontrol/A1.opus  (DITOLAK: tidak terdaftar)"))
        // Writing through the provider is never allowed.
        assertNull(provider.openFile(StickerContentProvider.uri("stickers_asset", "uji_aman", "A1.opus"), "w"))
        AccessLog.clear(app)
        AccessLog.add(app, "com.whatsapp", "buka file    /stickers_asset/uji_aman/A1.opus  (10765 byte)")
        assertTrue(AccessLog.read(app).contains("WhatsApp  buka file    /stickers_asset/uji_aman/A1.opus"))
        AccessLog.clear(app)
        assertEquals("", AccessLog.read(app))
    }

    // ---------- the screen ----------

    private fun allViews(view: View): List<View> =
        listOf(view) + ((view as? ViewGroup)?.let { g -> (0 until g.childCount).flatMap { allViews(g.getChildAt(it)) } } ?: emptyList())

    private fun screenText(activity: Activity) =
        allViews(activity.window.decorView).filterIsInstance<TextView>().joinToString("\n") { it.text.toString() }

    private fun openScreen(): MainActivity {
        val activity = Robolectric.buildActivity(MainActivity::class.java).setup().get()
        // The file check runs on a background thread and reports back to the main thread.
        repeat(100) {
            shadowOf(Looper.getMainLooper()).idle()
            if (!screenText(activity).contains("diperiksa…") && !screenText(activity).contains("Memeriksa file…")) return activity
            Thread.sleep(50)
        }
        return activity
    }

    private fun installFakeWhatsApp(pkg: String, version: String) {
        shadowOf(app.packageManager).installPackage(PackageInfo().apply {
            packageName = pkg
            versionName = version
            applicationInfo = ApplicationInfo().apply { packageName = pkg; enabled = true }
        })
    }

    @Test
    fun screenSaysSoWhenWhatsAppIsNotInstalled() {
        val text = screenText(openScreen())
        assertTrue(text, text.contains("WhatsApp: tidak terpasang"))
        assertTrue(text, text.contains("WhatsApp Business: tidak terpasang"))
        assertTrue(text, text.contains("WhatsApp belum terpasang di ponsel ini"))
        assertFalse(text, text.contains("Tambahkan ke"))
        assertTrue(text, text.contains("File: sesuai aturan WhatsApp"))
        assertFalse(text, text.contains("BERMASALAH"))
        assertTrue(text, text.contains("Belum ada. WhatsApp belum pernah membaca apa pun"))
    }

    @Test
    fun screenWarnsWhenWhatsAppIsTooOld() {
        installFakeWhatsApp("com.whatsapp", "2.26.40.5")
        val text = screenText(openScreen())
        assertTrue(text, text.contains("WhatsApp 2.26.40.5: TERLALU LAMA"))
    }

    @Test
    fun addButtonSendsTheOfficialRequestAndShowsWhatsAppsAnswerAsGiven() {
        installFakeWhatsApp("com.whatsapp", "2.26.48.74")
        val activity = openScreen()
        assertTrue(screenText(activity).contains("WhatsApp 2.26.48.74: versi cukup"))

        val buttons = allViews(activity.window.decorView).filterIsInstance<Button>().filter { it.text.toString() == "Tambahkan ke WhatsApp" }
        assertEquals(3, buttons.size)
        buttons[0].performClick()

        val request = shadowOf(activity).nextStartedActivityForResult
        assertEquals(200, request.requestCode)
        assertEquals("com.whatsapp.intent.action.ENABLE_STICKER_PACK", request.intent.action)
        assertEquals("com.whatsapp", request.intent.`package`)
        assertEquals("uji_aman", request.intent.getStringExtra("sticker_pack_id"))
        assertEquals("com.soundstickermaker.exportproof.stickercontentprovider", request.intent.getStringExtra("sticker_pack_authority"))
        assertEquals("SSM Uji Aman", request.intent.getStringExtra("sticker_pack_name"))

        // An invented refusal, to check the reason is shown word for word.
        shadowOf(activity).receiveResult(request.intent, Activity.RESULT_CANCELED, Intent().putExtra("validation_error", "contoh alasan penolakan"))
        shadowOf(Looper.getMainLooper()).idle()
        assertTrue(screenText(activity), screenText(activity).contains("DITOLAK. Alasan dari WhatsApp: contoh alasan penolakan [kode 0]"))

        // An invented cancel without a reason.
        allViews(activity.window.decorView).filterIsInstance<Button>().first { it.text.toString() == "Tambahkan ke WhatsApp" }.performClick()
        val second = shadowOf(activity).nextStartedActivityForResult
        shadowOf(activity).receiveResult(second.intent, Activity.RESULT_CANCELED, null)
        shadowOf(Looper.getMainLooper()).idle()
        assertTrue(screenText(activity), screenText(activity).contains("tidak ditambahkan (dibatalkan, atau WhatsApp tidak memberi alasan) [kode 0]"))

        // An invented success.
        allViews(activity.window.decorView).filterIsInstance<Button>().first { it.text.toString() == "Tambahkan ke WhatsApp" }.performClick()
        val third = shadowOf(activity).nextStartedActivityForResult
        shadowOf(activity).receiveResult(third.intent, Activity.RESULT_OK, null)
        shadowOf(Looper.getMainLooper()).idle()
        assertTrue(screenText(activity), screenText(activity).contains("BERHASIL, pack ditambahkan [kode -1]"))
        // WhatsApp's own "is this pack added" provider does not exist here, and the screen must not pretend it answered yes.
        assertTrue(screenText(activity), screenText(activity).contains("WhatsApp tidak menjawab apakah pack ini sudah ada"))
        assertFalse(screenText(activity), screenText(activity).contains("SUDAH ada di WhatsApp"))
    }
}
