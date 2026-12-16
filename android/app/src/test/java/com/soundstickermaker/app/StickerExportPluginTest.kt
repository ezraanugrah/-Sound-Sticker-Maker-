package com.soundstickermaker.app

import android.app.Activity
import android.app.Application
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageInfo
import android.graphics.drawable.ColorDrawable
import android.os.Looper
import android.util.Base64
import android.webkit.ServiceWorkerClient
import android.webkit.ServiceWorkerController
import android.webkit.ServiceWorkerWebSettings
import androidx.core.view.WindowCompat
import com.getcapacitor.JSObject
import com.getcapacitor.PluginCall
import org.json.JSONObject
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.Robolectric
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.Implementation
import org.robolectric.annotation.Implements
import org.robolectric.shadows.ShadowWebView
import java.io.File

/**
 * Starts the real MainActivity with Capacitor's bridge on a simulated Android and calls the plugin the way the
 * bridge does: one call object in, one answer out, in the shapes of lib/bridge.ts.
 *
 * There is no real WebView here, so the web editor is not running, and there is no WhatsApp: its answers below
 * are invented to check that the plugin passes them on unchanged.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], shadows = [StickerExportPluginTest.NoServiceWorkers::class])
class StickerExportPluginTest {

    /**
     * Capacitor asks the WebView engine for its service worker controller while it starts. The simulated Android
     * has no WebView engine to ask, so this hands back a controller that does nothing.
     */
    @Implements(ServiceWorkerController::class)
    class NoServiceWorkers {
        companion object {
            @JvmStatic
            @Implementation
            fun getInstance(): ServiceWorkerController = object : ServiceWorkerController() {
                override fun getServiceWorkerWebSettings(): ServiceWorkerWebSettings = throw UnsupportedOperationException()
                override fun setServiceWorkerClient(client: ServiceWorkerClient?) {}
            }
        }
    }

    private val app: Application get() = RuntimeEnvironment.getApplication()

    /** A call from the web side that keeps the answer instead of sending it to a WebView. */
    private class Call(method: String, options: JSONObject) :
        PluginCall(null, "StickerExport", "call-${++count}", method, JSObject.fromJSONObject(options)) {

        var answered = false
        var result: JSObject? = null
        var error: String? = null

        override fun resolve(data: JSObject) {
            answered = true
            result = data
        }

        override fun resolve() {
            answered = true
        }

        override fun reject(msg: String?, code: String?, ex: Exception?, data: JSObject?) {
            answered = true
            error = msg ?: "rejected"
        }

        companion object {
            var count = 0
        }
    }

    private fun start(): MainActivity {
        // Capacitor refuses to start without knowing the WebView engine's version; the simulation has to name one.
        ShadowWebView.setCurrentWebViewPackage(PackageInfo().apply {
            packageName = "com.google.android.webview"
            versionName = "140.0.7339.51"
        })
        return Robolectric.buildActivity(MainActivity::class.java).setup().get()
    }

    private fun plugin(activity: MainActivity): StickerExportPlugin {
        val handle = activity.getBridge().getPlugin("StickerExport")
        assertNotNull("MainActivity registers the plugin under the name lib/bridge.ts asks for", handle)
        return handle.instance as StickerExportPlugin
    }

    private fun options(vararg pairs: Pair<String, Any?>) = JSONObject().apply { for ((key, value) in pairs) put(key, value ?: JSONObject.NULL) }

    private fun base64(bytes: ByteArray) = Base64.encodeToString(bytes, Base64.NO_WRAP)

    private fun installFakeWhatsApp(pkg: String, version: String) {
        shadowOf(app.packageManager).installPackage(PackageInfo().apply {
            packageName = pkg
            versionName = version
            applicationInfo = ApplicationInfo().apply { packageName = pkg; enabled = true }
        })
    }

    private val files = listOf("tray.png", "A1.webp", "A1.opus", "A2.webp", "A3.webp")

    private fun syncOptions(identifier: String, version: String = "3") = Fixtures.packJson(
        identifier,
        listOf(
            Fixtures.stickerJson("A1.webp", "A1.opus"),
            Fixtures.stickerJson("A2.webp", null),
            Fixtures.stickerJson("A3.webp", null),
        ),
        name = "Party pack",
        version = version,
    )

    /** writeFile for every file, then syncPack, as lib/bridge.ts exportPack does. */
    private fun export(plugin: StickerExportPlugin, identifier: String) {
        for (name in files) {
            val write = Call("writeFile", options("identifier" to identifier, "name" to name, "data" to base64(Fixtures.bytes("aman/$name"))))
            plugin.writeFile(write)
            assertTrue(write.answered)
            assertNull(write.error)
            assertNull("writeFile resolves with nothing", write.result)
        }
        val sync = Call("syncPack", syncOptions(identifier))
        plugin.syncPack(sync)
        assertNull(sync.error)
        assertEquals("""{"problems":[]}""", sync.result.toString())
    }

    /** The phone is set to its light theme here, the case in which a careless shell would turn white. */
    @Test
    @Config(qualifiers = "notnight")
    fun theShellIsDarkWithLightSystemBarIconsEvenWhenThePhoneIsInLightMode() {
        val activity = start()
        val window = activity.window
        val background = activity.getColor(R.color.app_background)
        assertEquals(0xFF0B0B0F.toInt(), background)
        assertEquals(background, (window.decorView.background as ColorDrawable).color)

        shadowOf(Looper.getMainLooper()).idle()
        val bars = WindowCompat.getInsetsController(window, window.decorView)
        assertFalse("status bar icons are light", bars.isAppearanceLightStatusBars)
        assertFalse("navigation bar icons are light", bars.isAppearanceLightNavigationBars)
        assertEquals("Sound Sticker Maker", activity.title.toString())
    }

    @Test
    fun getWhatsAppInfoListsBothAppsWithTheirVersions() {
        installFakeWhatsApp("com.whatsapp", "2.26.40.5")
        val plugin = plugin(start())

        val call = Call("getWhatsAppInfo", JSONObject())
        plugin.getWhatsAppInfo(call)

        assertNull(call.error)
        val apps = call.result!!.getJSONArray("apps")
        assertEquals(2, apps.length())
        assertEquals(
            """{"package":"com.whatsapp","label":"WhatsApp","installed":true,"version":"2.26.40.5","newEnough":false}""",
            apps.getJSONObject(0).toString(),
        )
        assertEquals(
            """{"package":"com.whatsapp.w4b","label":"WhatsApp Business","installed":false,"version":null,"newEnough":false}""",
            apps.getJSONObject(1).toString(),
        )
    }

    @Test
    fun writeFileThenSyncPackMakesThePackReadableByWhatsAppsRoutes() {
        val plugin = plugin(start())
        export(plugin, "pack_abc")

        assertArrayEquals(Fixtures.bytes("aman/A1.opus"), File(app.filesDir, "packs/pack_abc/A1.opus").readBytes())
        app.contentResolver.query(StickerContentProvider.uri(app, "metadata", "pack_abc"), null, null, null, null)!!.use { c ->
            assertTrue(c.moveToFirst())
            assertEquals("Party pack", c.getString(c.getColumnIndexOrThrow("sticker_pack_name")))
            assertEquals("3", c.getString(c.getColumnIndexOrThrow("image_data_version")))
        }
        app.contentResolver.query(StickerContentProvider.uri(app, "stickers", "pack_abc"), null, null, null, null)!!.use { c ->
            val sounds = ArrayList<String?>()
            while (c.moveToNext()) sounds += c.getString(c.getColumnIndexOrThrow("sticker_sound_file_name"))
            assertEquals(listOf("A1.opus", null, null), sounds)
        }
    }

    @Test
    fun syncPackAnswersWithProblemsInWordsAndWriteFileRejectsBadNames() {
        val plugin = plugin(start())

        val bad = Call("writeFile", options("identifier" to "pack_abc", "name" to "../tray.png", "data" to base64(ByteArray(4))))
        plugin.writeFile(bad)
        assertEquals("The file name is not valid.", bad.error)
        val notBase64 = Call("writeFile", options("identifier" to "pack_abc", "name" to "tray.png", "data" to "***"))
        plugin.writeFile(notBase64)
        assertEquals("The file data is not valid base64.", notBase64.error)
        assertFalse(File(app.filesDir, "staging").exists())

        // Only the icon and two stickers arrive, and the request lists two.
        for (name in listOf("tray.png", "A1.webp", "A2.webp")) {
            plugin.writeFile(Call("writeFile", options("identifier" to "pack_abc", "name" to name, "data" to base64(Fixtures.bytes("aman/$name")))))
        }
        val sync = Call(
            "syncPack",
            Fixtures.packJson("pack_abc", listOf(Fixtures.stickerJson("A1.webp", null), Fixtures.stickerJson("A2.webp", "A2.opus"))),
        )
        plugin.syncPack(sync)
        assertNull(sync.error)
        assertEquals(
            listOf(
                "The pack has 2 stickers; WhatsApp needs 3 to 30.",
                "The sound of sticker 2 (\"A2\") was not received by the app (file A2.opus).",
            ),
            sync.result!!.getJSONArray("problems").let { p -> (0 until p.length()).map { p.getString(it) } },
        )
    }

    @Test
    fun addToWhatsAppSendsTheOfficialRequestAndReturnsWhatsAppsAnswerAsGiven() {
        installFakeWhatsApp("com.whatsapp", "2.26.48.74")
        val activity = start()
        val plugin = plugin(activity)
        export(plugin, "pack_abc")

        fun ask(): Pair<Call, Intent> {
            val call = Call("addToWhatsApp", options("identifier" to "pack_abc", "package" to "com.whatsapp"))
            plugin.addToWhatsApp(call)
            shadowOf(Looper.getMainLooper()).idle()
            val request = shadowOf(activity).nextStartedActivityForResult
            assertNotNull("WhatsApp's screen is asked for", request)
            assertFalse("no answer before WhatsApp gives one", call.answered)
            return call to request.intent
        }
        fun answer(intent: Intent, resultCode: Int, data: Intent?) {
            shadowOf(activity).receiveResult(intent, resultCode, data)
            shadowOf(Looper.getMainLooper()).idle()
        }

        // The request itself.
        val (first, intent) = ask()
        assertEquals("com.whatsapp.intent.action.ENABLE_STICKER_PACK", intent.action)
        assertEquals("com.whatsapp", intent.`package`)
        assertEquals("pack_abc", intent.getStringExtra("sticker_pack_id"))
        assertEquals("com.soundstickermaker.app.stickercontentprovider", intent.getStringExtra("sticker_pack_authority"))
        assertEquals("Party pack", intent.getStringExtra("sticker_pack_name"))

        // An invented refusal: the reason comes back word for word.
        answer(intent, Activity.RESULT_CANCELED, Intent().putExtra("validation_error", "invented reason: sound too long"))
        assertEquals("""{"status":"rejected","error":"invented reason: sound too long"}""", first.result.toString())

        // An invented cancel without a reason.
        val (second, secondIntent) = ask()
        answer(secondIntent, Activity.RESULT_CANCELED, null)
        assertEquals("""{"status":"cancelled","error":null}""", second.result.toString())

        // An invented success.
        val (third, thirdIntent) = ask()
        answer(thirdIntent, Activity.RESULT_OK, null)
        assertEquals("""{"status":"added","error":null}""", third.result.toString())
    }

    @Test
    fun addToWhatsAppSaysUnavailableWhenThatWhatsAppIsNotInstalled() {
        installFakeWhatsApp("com.whatsapp", "2.26.48.74")
        val activity = start()
        val plugin = plugin(activity)
        export(plugin, "pack_abc")

        val business = Call("addToWhatsApp", options("identifier" to "pack_abc", "package" to "com.whatsapp.w4b"))
        plugin.addToWhatsApp(business)
        shadowOf(Looper.getMainLooper()).idle()
        assertEquals("""{"status":"unavailable","error":null}""", business.result.toString())
        assertNull("nothing was opened", shadowOf(activity).nextStartedActivityForResult)

        // Installed, but with no screen that takes this request (a WhatsApp from before third-party stickers,
        // say): Android refuses to open anything, and that too is "unavailable", not a crash and not "added".
        shadowOf(app).checkActivities(true)
        val noScreen = Call("addToWhatsApp", options("identifier" to "pack_abc", "package" to "com.whatsapp"))
        plugin.addToWhatsApp(noScreen)
        shadowOf(Looper.getMainLooper()).idle()
        assertNull(noScreen.error)
        assertEquals("""{"status":"unavailable","error":null}""", noScreen.result.toString())
        shadowOf(app).checkActivities(false)

        // Requests that make no sense are refused outright; they are never reported as WhatsApp's answer.
        val stranger = Call("addToWhatsApp", options("identifier" to "pack_abc", "package" to "com.example.other"))
        plugin.addToWhatsApp(stranger)
        assertEquals("Unknown WhatsApp package: com.example.other", stranger.error)
        val unknownPack = Call("addToWhatsApp", options("identifier" to "never_synced", "package" to "com.whatsapp"))
        plugin.addToWhatsApp(unknownPack)
        assertEquals("This pack has not been prepared for WhatsApp yet.", unknownPack.error)
        assertNull(shadowOf(activity).nextStartedActivityForResult)
    }

    @Test
    fun getPackStatusCoversInstalledAppsOnlyAndNeverGuesses() {
        val plugin = plugin(start())

        val none = Call("getPackStatus", options("identifier" to "pack_abc"))
        plugin.getPackStatus(none)
        assertEquals("""{"statuses":[]}""", none.result.toString())

        // Installed, but (in this simulation) WhatsApp's own provider is not there to answer: null, not false.
        installFakeWhatsApp("com.whatsapp.w4b", "2.26.48.74")
        val silent = Call("getPackStatus", options("identifier" to "pack_abc"))
        plugin.getPackStatus(silent)
        assertEquals("""{"statuses":[{"package":"com.whatsapp.w4b","added":null}]}""", silent.result.toString())
    }

    @Test
    fun removePackDeletesItAndTheAccessLogCanBeReadAndCleared() {
        val plugin = plugin(start())
        export(plugin, "pack_abc")
        AccessLog.add(app, "com.whatsapp", "open file  /stickers_asset/pack_abc/A1.opus  (10765 bytes)")

        val log = Call("getAccessLog", JSONObject())
        plugin.getAccessLog(log)
        assertTrue(log.result!!.getString("text")!!.endsWith("  WhatsApp  open file  /stickers_asset/pack_abc/A1.opus  (10765 bytes)\n"))

        val clear = Call("clearAccessLog", JSONObject())
        plugin.clearAccessLog(clear)
        assertTrue(clear.answered)
        val empty = Call("getAccessLog", JSONObject())
        plugin.getAccessLog(empty)
        assertEquals("""{"text":""}""", empty.result.toString())

        val remove = Call("removePack", options("identifier" to "pack_abc"))
        plugin.removePack(remove)
        assertTrue(remove.answered)
        assertNull(remove.error)
        assertFalse(File(app.filesDir, "packs/pack_abc").exists())
        assertEquals(0, app.contentResolver.query(StickerContentProvider.uri(app, "metadata"), null, null, null, null)!!.use { it.count })

        val crafted = Call("removePack", options("identifier" to "../packs"))
        plugin.removePack(crafted)
        assertEquals("The pack identifier is not valid.", crafted.error)
    }

    @Test
    fun saveToDownloadsAnswersSavedOrAReason() {
        val plugin = plugin(start())
        val call = Call("saveToDownloads", options("name" to "Happy cat.webp", "mimeType" to "image/webp", "data" to base64(Fixtures.bytes("aman/A1.webp"))))
        plugin.saveToDownloads(call)
        assertNull(call.error)
        assertEquals("""{"saved":true,"reason":null}""", call.result.toString())
    }
}
