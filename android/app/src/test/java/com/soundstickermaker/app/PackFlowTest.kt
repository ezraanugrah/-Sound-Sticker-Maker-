package com.soundstickermaker.app

import android.app.Application
import android.net.Uri
import org.json.JSONObject
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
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
 * Runs the app's own side on a simulated Android (Robolectric): files arrive in staging, are checked, become a
 * pack, and are read back through the content provider by the routes WhatsApp uses.
 *
 * WhatsApp is NOT involved. Nothing here is evidence that WhatsApp accepts a pack.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class PackFlowTest {

    private val app: Application get() = RuntimeEnvironment.getApplication()
    private val packs get() = PackRepository(app)
    private val resolver get() = app.contentResolver
    private val authority get() = StickerContentProvider.authority(app)

    private fun uri(vararg path: String) = StickerContentProvider.uri(app, *path)

    private fun sync(json: JSONObject) = packs.sync(Pack.fromJson(json))

    private fun served(uri: Uri): ByteArray? = try {
        resolver.openInputStream(uri)?.use { it.readBytes() }
    } catch (e: Exception) {
        null
    }

    private fun served(pack: String, name: String) = served(uri("stickers_asset", pack, name))

    private fun rows(uri: Uri): Int = resolver.query(uri, null, null, null, null)!!.use { it.count }

    private fun version(pack: String): String? = resolver.query(uri("metadata", pack), null, null, null, null)!!.use { c ->
        if (c.moveToFirst()) c.getString(c.getColumnIndexOrThrow("image_data_version")) else null
    }

    // ---------- two packs made of the real fixture files ----------

    private val amanFiles = listOf("tray.png", "A1.webp", "A1.opus", "A2.webp", "A2.opus", "A3.webp", "A3.opus")
    private val batasFiles = listOf("tray.png", "B1.webp", "B1.opus", "B2.webp", "B2.opus", "B3.webp")

    private fun stageAman(id: String) = amanFiles.forEach { packs.stage(id, it, Fixtures.bytes("aman/$it")) }
    private fun stageBatas(id: String) = batasFiles.forEach { packs.stage(id, it, Fixtures.bytes("batas/$it")) }

    private val amanStickers
        get() = listOf(
            Fixtures.stickerJson("A1.webp", "A1.opus"),
            Fixtures.stickerJson("A2.webp", "A2.opus"),
            Fixtures.stickerJson("A3.webp", "A3.opus"),
        )

    private val batasStickers
        get() = listOf(
            Fixtures.stickerJson("B1.webp", "B1.opus", emojis = listOf("⏱️", "🔊"), accessibilityText = "Ten seconds with sound"),
            Fixtures.stickerJson("B2.webp", "B2.opus", emojis = listOf("🎵")),
            Fixtures.stickerJson("B3.webp", null, emojis = listOf("🤫"), accessibilityText = "No sound"),
        )

    private fun aman(id: String, version: String = "1") = Fixtures.packJson(id, amanStickers, version = version)
    private fun batas(id: String, version: String = "1") =
        Fixtures.packJson(id, batasStickers, name = "Limits", publisher = "Tester", version = version)

    // ---------- staging, sync, and what the provider then shows ----------

    @Test
    fun stagedFilesAreInvisibleUntilSyncedThenListedWithTheOfficialColumns() {
        stageAman("pack_one")
        assertTrue(File(app.filesDir, "staging/pack_one/A1.opus").isFile)
        assertEquals(0, rows(uri("metadata")))
        assertEquals(0, rows(uri("stickers", "pack_one")))
        assertNull(served("pack_one", "A1.webp"))

        assertEquals(emptyList<String>(), sync(aman("pack_one", version = "7")))

        assertFalse("staging is cleared", File(app.filesDir, "staging/pack_one").exists())
        assertTrue(File(app.filesDir, "packs/pack_one/pack.json").isFile)
        assertEquals(
            setOf("pack.json") + amanFiles,
            File(app.filesDir, "packs/pack_one").list()!!.toSet(),
        )

        resolver.query(uri("metadata"), null, null, null, null)!!.use { c ->
            assertEquals(1, c.count)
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
            c.moveToFirst()
            assertEquals("pack_one", c.getString(c.getColumnIndexOrThrow("sticker_pack_identifier")))
            assertEquals("My Sound Stickers", c.getString(c.getColumnIndexOrThrow("sticker_pack_name")))
            assertEquals("Me", c.getString(c.getColumnIndexOrThrow("sticker_pack_publisher")))
            assertEquals("tray.png", c.getString(c.getColumnIndexOrThrow("sticker_pack_icon")))
            assertEquals("7", c.getString(c.getColumnIndexOrThrow("image_data_version")))
            assertEquals(0, c.getInt(c.getColumnIndexOrThrow("whatsapp_will_not_cache_stickers")))
            assertEquals(1, c.getInt(c.getColumnIndexOrThrow("animated_sticker_pack")))
        }
        assertEquals(1, rows(uri("metadata", "pack_one")))
        assertEquals(0, rows(uri("metadata", "no_such_pack")))
        assertEquals(0, rows(uri("stickers", "no_such_pack")))

        assertEquals("vnd.android.cursor.dir/vnd.$authority.metadata", resolver.getType(uri("metadata")))
        assertEquals("vnd.android.cursor.item/vnd.$authority.metadata", resolver.getType(uri("metadata", "pack_one")))
        assertEquals("vnd.android.cursor.dir/vnd.$authority.stickers", resolver.getType(uri("stickers", "pack_one")))
        assertThrows(IllegalArgumentException::class.java) { resolver.query(uri("something_else"), null, null, null, null) }
    }

    @Test
    fun providerServesEveryPackInStorage() {
        stageAman("pack_one")
        stageBatas("pack_two")
        assertEquals(emptyList<String>(), sync(aman("pack_one")))
        assertEquals(emptyList<String>(), sync(batas("pack_two", version = "12")))

        resolver.query(uri("metadata"), null, null, null, null)!!.use { c ->
            val seen = ArrayList<List<String>>()
            while (c.moveToNext()) seen += listOf(c.getString(0), c.getString(1), c.getString(2), c.getString(10))
            assertEquals(
                listOf(
                    listOf("pack_one", "My Sound Stickers", "Me", "1"),
                    listOf("pack_two", "Limits", "Tester", "12"),
                ),
                seen,
            )
        }
    }

    @Test
    fun stickerListHasTheSoundColumnAndNullForAStickerWithoutSound() {
        stageBatas("pack_two")
        assertEquals(emptyList<String>(), sync(batas("pack_two")))

        resolver.query(uri("stickers", "pack_two"), null, null, null, null)!!.use { c ->
            assertArrayEquals(
                arrayOf("sticker_file_name", "sticker_emoji", "sticker_accessibility_text", "sticker_sound_file_name"),
                c.columnNames,
            )
            val seen = ArrayList<List<String?>>()
            while (c.moveToNext()) {
                seen += listOf(c.getString(0), c.getString(1), c.getString(2), c.getString(3))
                if (c.getString(0) == "B3.webp") assertTrue(c.isNull(3))
            }
            assertEquals(
                listOf(
                    listOf("B1.webp", "⏱️,🔊", "Ten seconds with sound", "B1.opus"),
                    listOf("B2.webp", "🎵", "B2", "B2.opus"),
                    listOf("B3.webp", "🤫", "No sound", null),
                ),
                seen,
            )
        }

        // pack.json, written next to the files, says the same.
        val json = JSONObject(File(app.filesDir, "packs/pack_two/pack.json").readText())
        assertEquals("pack_two", json.getString("identifier"))
        assertEquals("tray.png", json.getString("trayFile"))
        assertEquals("B1.opus", json.getJSONArray("stickers").getJSONObject(0).getString("soundFile"))
        assertTrue(json.getJSONArray("stickers").getJSONObject(2).isNull("soundFile"))
    }

    @Test
    fun servedBytesAreIdenticalToTheStagedFiles() {
        stageAman("pack_one")
        stageBatas("pack_two")
        assertEquals(emptyList<String>(), sync(aman("pack_one")))
        assertEquals(emptyList<String>(), sync(batas("pack_two")))

        for (name in amanFiles) assertArrayEquals(name, Fixtures.bytes("aman/$name"), served("pack_one", name))
        for (name in batasFiles) assertArrayEquals(name, Fixtures.bytes("batas/$name"), served("pack_two", name))

        // The length WhatsApp is told is the real length of the file.
        resolver.openAssetFileDescriptor(uri("stickers_asset", "pack_one", "A1.opus"), "r")!!.use { descriptor ->
            assertEquals(Fixtures.bytes("aman/A1.opus").size.toLong(), descriptor.length)
        }

        assertEquals("image/webp", resolver.getType(uri("stickers_asset", "pack_one", "A1.webp")))
        assertEquals("audio/ogg", resolver.getType(uri("stickers_asset", "pack_one", "A1.opus")))
        assertEquals("image/png", resolver.getType(uri("stickers_asset", "pack_one", "tray.png")))
    }

    // ---------- what the provider refuses ----------

    @Test
    fun unlistedFilesAndCraftedNamesAreRefused() {
        stageAman("pack_one")
        packs.stage("pack_one", "extra.webp", Fixtures.bytes("aman/A3.webp"))
        stageBatas("pack_two")
        assertEquals(emptyList<String>(), sync(aman("pack_one")))
        assertEquals(emptyList<String>(), sync(batas("pack_two")))

        // Staged but not listed by the pack: never copied, never served.
        assertFalse(File(app.filesDir, "packs/pack_one/extra.webp").exists())
        assertNull(served("pack_one", "extra.webp"))
        // Put into the pack folder by hand, still not listed.
        File(app.filesDir, "packs/pack_one/planted.webp").writeBytes(Fixtures.bytes("aman/A3.webp"))
        assertNull(served("pack_one", "planted.webp"))
        // The description file itself.
        assertNull(served("pack_one", "pack.json"))
        // A real file of another pack.
        assertNull(served("pack_one", "B1.webp"))
        assertNull(served("pack_two", "A1.opus"))
        // Names that try to leave the folder. appendPath keeps each of these as one path segment, the way a
        // percent-encoded request from another app would arrive.
        assertNull(served("pack_one", "../pack_two/B1.webp"))
        assertNull(served("pack_one", "../../access.log"))
        assertNull(served("pack_one", ".."))
        assertNull(served("pack_one", "."))
        assertNull(served("..", "access.log"))
        assertNull(served("../packs/pack_one", "A1.webp"))
        assertNull(served("no_such_pack", "A1.webp"))
        assertNull(served(Uri.parse("content://$authority/stickers_asset/pack_one/..%2Fpack_two%2FB1.webp")))
        // Plain dot segments make a path that is not a file route at all.
        assertNull(served(Uri.parse("content://$authority/stickers_asset/pack_one/../pack_two/B1.webp")))
        assertNull(served(Uri.parse("content://$authority/stickers_asset/pack_one")))
        assertNull(served(Uri.parse("content://$authority/stickers_asset/pack_one/A1.webp/more")))

        // The listed file is of course still there.
        assertArrayEquals(Fixtures.bytes("aman/A1.webp"), served("pack_one", "A1.webp"))
    }

    @Test
    fun nothingCanBeWrittenThroughTheProvider() {
        stageAman("pack_one")
        assertEquals(emptyList<String>(), sync(aman("pack_one")))
        val file = uri("stickers_asset", "pack_one", "A1.opus")
        val provider = resolver.acquireContentProviderClient(authority)!!.localContentProvider!!

        provider.openFile(file, "r")!!.close()
        provider.openAssetFile(file, "r")!!.close()
        /** Whether the file can be opened in [mode] the way another app would ask, through the resolver. */
        fun opens(mode: String): Boolean = try {
            resolver.openAssetFileDescriptor(file, mode)?.close() != null
        } catch (e: Exception) {
            false
        }
        assertTrue(opens("r"))
        for (mode in listOf("w", "wt", "wa", "rw", "rwt")) {
            assertNull(mode, provider.openFile(file, mode))
            assertNull(mode, provider.openAssetFile(file, mode))
            assertFalse(mode, opens(mode))
        }
        assertThrows(UnsupportedOperationException::class.java) { provider.insert(uri("metadata"), null) }
        assertThrows(UnsupportedOperationException::class.java) { provider.update(uri("metadata", "pack_one"), null, null, null) }
        assertThrows(UnsupportedOperationException::class.java) { provider.delete(uri("metadata", "pack_one"), null, null) }

        assertArrayEquals(Fixtures.bytes("aman/A1.opus"), File(app.filesDir, "packs/pack_one/A1.opus").readBytes())
    }

    @Test
    fun stagingRefusesNamesThatAreNotPlainFileNames() {
        val bytes = Fixtures.bytes("aman/tray.png")
        for (name in listOf("", ".", "..", "a/b.png", "../tray.png", "a\\b.png", "a b.png", "tray..png", "é.png", "x".repeat(129), "pack.json")) {
            assertThrows(name, IllegalArgumentException::class.java) { packs.stage("pack_one", name, bytes) }
        }
        for (identifier in listOf("", ".", "..", "../pack_one", "a/b", "pack one", "x".repeat(129))) {
            assertThrows(identifier, IllegalArgumentException::class.java) { packs.stage(identifier, "tray.png", bytes) }
        }
        assertFalse(File(app.filesDir, "staging").exists())
        assertFalse(File(app.filesDir, "tray.png").exists())

        packs.stage("pack_mb1k2x9abc", "sticker_1a2b-3.webp", bytes)
        packs.stage("pack_mb1k2x9abc", "x".repeat(128), bytes)
        assertArrayEquals(bytes, File(app.filesDir, "staging/pack_mb1k2x9abc/sticker_1a2b-3.webp").readBytes())
    }

    // ---------- syncPack refusing a pack ----------

    private fun fingerprint(pack: String): Map<String, Int> =
        File(app.filesDir, "packs/$pack").listFiles()!!.associate { it.name to it.readBytes().contentHashCode() }

    @Test
    fun syncRejectsPacksOutsideTheLimitsAndLeavesThePreviousVersionInPlace() {
        stageAman("p")
        assertEquals(emptyList<String>(), sync(aman("p", version = "1")))
        val before = fingerprint("p")

        /** Stages a complete good pack, breaks it with [breakIt], and expects exactly [expected] from version 2. */
        fun rejected(expected: String, json: JSONObject = aman("p", version = "2"), breakIt: () -> Unit = {}) {
            stageAman("p")
            breakIt()
            val problems = sync(json)
            assertEquals(1, problems.size)
            assertTrue("expected <$expected> but got <${problems[0]}>", Regex(expected).matches(problems[0]))
            assertEquals("version 1 is still the pack", "1", version("p"))
            assertEquals(before, fingerprint("p"))
            assertArrayEquals(Fixtures.bytes("aman/A1.webp"), served("p", "A1.webp"))
        }
        fun exactly(text: String) = Regex.escape(text)

        val a1 = Fixtures.bytes("aman/A1.webp")
        val a1Sound = Fixtures.bytes("aman/A1.opus")
        val tray = Fixtures.bytes("aman/tray.png")

        // Too few and too many stickers.
        rejected(exactly("Paket berisi 2 stiker; WhatsApp butuh 3 sampai 30."), json = Fixtures.packJson("p", amanStickers.take(2), version = "2"))
        rejected(exactly("Paket berisi 1 stiker; WhatsApp butuh 3 sampai 30."), json = Fixtures.packJson("p", amanStickers.take(1), version = "2"))
        rejected(
            exactly("Paket berisi 31 stiker; WhatsApp butuh 3 sampai 30."),
            json = Fixtures.packJson("p", List(31) { Fixtures.stickerJson("A1.webp", null) }, version = "2"),
        )

        // The animation.
        rejected("""Stiker 2 \("A2"\) berdurasi 1\d(,\d+)? detik; WhatsApp membolehkan paling lama 10 detik\.""") {
            packs.stage("p", "A2.webp", Fixtures.withFirstFrameMs(Fixtures.bytes("aman/A2.webp"), 9000))
        }
        rejected(exactly("Stiker 1 (\"A1\") punya gambar yang tampil 5 ms; tiap gambar harus tampil paling singkat 8 ms.")) {
            packs.stage("p", "A1.webp", Fixtures.withFirstFrameMs(a1, 5))
        }
        rejected(exactly("Stiker 1 (\"A1\") berukuran 480 x 512 piksel; harus tepat 512 x 512.")) {
            packs.stage("p", "A1.webp", Fixtures.withCanvasWidth(a1, 480))
        }
        rejected(exactly("Stiker 1 (\"A1\") berukuran 501 KB; WhatsApp membolehkan paling besar 500 KB.")) {
            packs.stage("p", "A1.webp", Fixtures.paddedTo(a1, 500 * 1024 + 1))
        }
        rejected(exactly("Stiker 3 (\"A3\") bukan gambar WebP bergerak.")) {
            packs.stage("p", "A3.webp", tray)
        }
        rejected(
            exactly("Stiker 3 (\"A9\") belum diterima aplikasi (file A9.webp)."),
            json = Fixtures.packJson("p", amanStickers.take(2) + Fixtures.stickerJson("A9.webp", null), version = "2"),
        )

        // The sound.
        rejected(exactly("Suara stiker 3 (\"A3\") bukan suara Ogg Opus.")) {
            packs.stage("p", "A3.opus", Fixtures.bytes("aman/tray.png"))
        }
        rejected(exactly("Suara stiker 1 (\"A1\") berukuran 257 KB; WhatsApp membolehkan paling besar 256 KB.")) {
            packs.stage("p", "A1.opus", Fixtures.paddedTo(a1Sound, 256 * 1024 + 1))
        }
        rejected(exactly("Suara stiker 1 (\"A1\") berdurasi 12,5 detik; WhatsApp membolehkan paling lama 10 detik.")) {
            packs.stage("p", "A1.opus", Fixtures.withOpusDurationMs(a1Sound, 12_500))
        }
        rejected(
            exactly("Suara stiker 1 (\"A1\") harus berupa file yang namanya berakhiran \".opus\"."),
            json = Fixtures.packJson("p", listOf(Fixtures.stickerJson("A1.webp", "A1.ogg")) + amanStickers.drop(1), version = "2"),
        ) {
            packs.stage("p", "A1.ogg", a1Sound)
        }

        // The pack icon.
        rejected(exactly("Ikon paket bukan gambar PNG.")) { packs.stage("p", "tray.png", a1Sound) }
        rejected(exactly("Ikon paket berukuran 51 KB; WhatsApp membolehkan paling besar 50 KB.")) {
            packs.stage("p", "tray.png", Fixtures.paddedTo(tray, 50 * 1024 + 1))
        }
        rejected(exactly("Ikon paket belum diterima aplikasi (file icon.png)."), json = Fixtures.packJson("p", amanStickers, version = "2", trayFile = "icon.png"))

        // Emojis and texts.
        rejected(
            exactly("Stiker 1 (\"A1\") punya 0 emoji; WhatsApp butuh 1 sampai 3."),
            json = Fixtures.packJson("p", listOf(Fixtures.stickerJson("A1.webp", "A1.opus", emojis = emptyList())) + amanStickers.drop(1), version = "2"),
        )
        rejected(
            exactly("Stiker 1 (\"A1\") punya 4 emoji; WhatsApp butuh 1 sampai 3."),
            json = Fixtures.packJson("p", listOf(Fixtures.stickerJson("A1.webp", "A1.opus", emojis = listOf("😀", "😁", "😂", "🤣"))) + amanStickers.drop(1), version = "2"),
        )
        rejected(exactly("Nama paket kosong."), json = Fixtures.packJson("p", amanStickers, name = "", version = "2"))
        rejected(
            exactly("Nama pembuat berisi 129 karakter; WhatsApp membolehkan paling banyak 128."),
            json = Fixtures.packJson("p", amanStickers, publisher = "x".repeat(129), version = "2"),
        )

        // Still version 1, byte for byte, after all of that.
        assertEquals("1", version("p"))
        assertEquals(before, fingerprint("p"))

        // And a good version 2 does replace it.
        stageAman("p")
        assertEquals(emptyList<String>(), sync(aman("p", version = "2")))
        assertEquals("2", version("p"))
    }

    @Test
    fun syncReportsEveryProblemAtOnce() {
        stageAman("p")
        packs.stage("p", "A1.webp", Fixtures.paddedTo(Fixtures.bytes("aman/A1.webp"), 600 * 1024))
        packs.stage("p", "A2.opus", Fixtures.bytes("aman/A1.webp"))
        val problems = sync(Fixtures.packJson("p", amanStickers.take(2), publisher = "  "))
        assertEquals(
            listOf(
                "Nama pembuat kosong.",
                "Paket berisi 2 stiker; WhatsApp butuh 3 sampai 30.",
                "Stiker 1 (\"A1\") berukuran 600 KB; WhatsApp membolehkan paling besar 500 KB.",
                "Suara stiker 2 (\"A2\") bukan suara Ogg Opus.",
            ),
            problems,
        )
        // Nothing was made visible, and the staged files are still there for another try.
        assertEquals(0, rows(uri("metadata")))
        assertFalse(File(app.filesDir, "packs/p").exists())
        assertTrue(File(app.filesDir, "staging/p/A3.webp").isFile)
    }

    @Test
    fun syncRefusesAnIdentifierThatIsNotAPlainName() {
        stageAman("p")
        for (identifier in listOf("../p", "p/../p", "p p", "..")) {
            assertEquals(
                identifier,
                listOf("Pengenal paket tidak sah: pakai 1 sampai 128 huruf, angka, \"_\", \".\" atau \"-\"."),
                sync(aman(identifier)),
            )
        }
        assertEquals(listOf("Paket tidak punya pengenal."), sync(aman("")))
        // A request with nothing in it is answered in words, not with a crash.
        val empty = packs.sync(Pack.fromJson(JSONObject()))
        assertEquals(listOf("Paket tidak punya pengenal."), empty)
        assertEquals(0, rows(uri("metadata")))
    }

    @Test
    fun aNewVersionReplacesThePackCompletely() {
        stageAman("p")
        assertEquals(emptyList<String>(), sync(aman("p", version = "1")))
        assertArrayEquals(Fixtures.bytes("aman/tray.png"), served("p", "tray.png"))

        // Version 2 of the same pack has different stickers.
        stageBatas("p")
        assertEquals(emptyList<String>(), sync(batas("p", version = "2")))

        assertEquals("2", version("p"))
        assertEquals(setOf("pack.json") + batasFiles, File(app.filesDir, "packs/p").list()!!.toSet())
        assertArrayEquals(Fixtures.bytes("batas/tray.png"), served("p", "tray.png"))
        assertArrayEquals(Fixtures.bytes("batas/B3.webp"), served("p", "B3.webp"))
        assertNull("a sticker of version 1 is gone", served("p", "A1.webp"))
        assertFalse(File(app.filesDir, "packs-swap/old/p").exists())
        assertFalse(File(app.filesDir, "packs-swap/new/p").exists())
        assertEquals(1, rows(uri("metadata")))
    }

    // ---------- removing, and reading storage as it is now ----------

    @Test
    fun removingAPackMakesItDisappearFromTheProvider() {
        stageAman("pack_one")
        stageBatas("pack_two")
        assertEquals(emptyList<String>(), sync(aman("pack_one")))
        assertEquals(emptyList<String>(), sync(batas("pack_two")))
        packs.stage("pack_one", "A1.webp", Fixtures.bytes("aman/A1.webp"))
        assertEquals(2, rows(uri("metadata")))

        packs.remove("pack_one")

        assertEquals(1, rows(uri("metadata")))
        assertEquals(0, rows(uri("metadata", "pack_one")))
        assertEquals(0, rows(uri("stickers", "pack_one")))
        assertNull(served("pack_one", "A1.webp"))
        assertNull(served("pack_one", "tray.png"))
        assertFalse(File(app.filesDir, "packs/pack_one").exists())
        assertFalse(File(app.filesDir, "staging/pack_one").exists())
        // The other pack is untouched.
        assertEquals(3, rows(uri("stickers", "pack_two")))
        assertArrayEquals(Fixtures.bytes("batas/B1.opus"), served("pack_two", "B1.opus"))

        // Removing what is not there, or asking with a crafted name, harms nothing.
        packs.remove("pack_one")
        assertThrows(IllegalArgumentException::class.java) { packs.remove("../packs") }
        assertThrows(IllegalArgumentException::class.java) { packs.remove("..") }
        assertEquals(1, rows(uri("metadata")))
    }

    @Test
    fun everyReadComesFromStorageAsItIsNow() {
        stageAman("p")
        assertEquals(emptyList<String>(), sync(aman("p", version = "1")))
        assertEquals("1", version("p"))

        // Change storage behind the provider's back: it must not answer from memory.
        val description = File(app.filesDir, "packs/p/pack.json")
        description.writeText(description.readText().replace("\"version\":\"1\"", "\"version\":\"99\""))
        assertEquals("99", version("p"))

        File(app.filesDir, "packs/p").deleteRecursively()
        assertEquals(0, rows(uri("metadata")))
        assertNull(served("p", "A1.webp"))

        // A folder without a readable description is not a pack.
        File(app.filesDir, "packs/broken").mkdirs()
        File(app.filesDir, "packs/broken/pack.json").writeText("{ not json")
        File(app.filesDir, "packs/renamed").mkdirs()
        File(app.filesDir, "packs/renamed/pack.json").writeText(Pack.fromJson(aman("another_name")).toJson().toString())
        assertEquals(0, rows(uri("metadata")))
    }

    @Test
    fun syncAndRemoveTellWatchersThatThePackChanged() {
        fun notified() = shadowOf(resolver).notifiedUris.map { it.uri }

        stageAman("p")
        sync(Fixtures.packJson("p", amanStickers.take(2)))
        assertEquals("a refused pack changes nothing", emptyList<Uri>(), notified())

        assertEquals(emptyList<String>(), sync(aman("p")))
        assertEquals(listOf(uri("metadata"), uri("metadata", "p"), uri("stickers", "p")), notified())

        packs.remove("p")
        assertEquals(6, notified().size)
        assertEquals(listOf(uri("metadata"), uri("metadata", "p"), uri("stickers", "p")), notified().takeLast(3))
    }

    @Test
    fun aSwapCutShortIsPutRightWhenTheAppStartsAgain() {
        stageAman("p")
        assertEquals(emptyList<String>(), sync(aman("p", version = "1")))
        // Robolectric creates the provider on its first use; use it now so that it exists before the trouble.
        assertEquals("1", version("p"))

        /** The moment between the two renames of a sync: the old pack set aside, the new one not yet in place. */
        fun cutShort() {
            File(app.filesDir, "packs-swap/old").mkdirs()
            File(app.filesDir, "packs-swap/new/p").mkdirs()
            File(app.filesDir, "packs-swap/new/p/half.webp").writeBytes(ByteArray(10))
            assertTrue(File(app.filesDir, "packs/p").renameTo(File(app.filesDir, "packs-swap/old/p")))
            assertEquals(0, rows(uri("metadata")))
        }
        fun assertPutRight() {
            assertEquals("1", version("p"))
            assertArrayEquals(Fixtures.bytes("aman/A2.opus"), served("p", "A2.opus"))
            assertFalse(File(app.filesDir, "packs-swap/old/p").exists())
            assertFalse(File(app.filesDir, "packs-swap/new").exists())
        }

        cutShort()
        packs.recover()
        assertPutRight()

        // The provider does this by itself when it is created, which on a phone is when the app's process starts.
        cutShort()
        Robolectric.setupContentProvider(StickerContentProvider::class.java, authority)
        assertPutRight()
    }

    // ---------- the access log ----------

    @Test
    fun accessLogRecordsOtherAppsAndSkipsTheAppItself() {
        stageAman("p")
        assertEquals(emptyList<String>(), sync(aman("p")))
        AccessLog.clear(app)

        // A read the app makes from its own provider carries the app's own package name and is not recorded.
        // (Only file reads are tried here: Robolectric hands a query straight to the provider with no caller
        // name at all, which a phone never does.)
        assertArrayEquals(Fixtures.bytes("aman/A1.opus"), served("p", "A1.opus"))
        AccessLog.add(app, app.packageName, "baca daftar  /metadata  (1 baris)")
        assertEquals("", AccessLog.read(app))

        // A read that does not come from the app itself is recorded, sound files and refusals included. The
        // provider is called directly here, so there is no caller name; on a phone the caller would be WhatsApp.
        val provider = resolver.acquireContentProviderClient(authority)!!.localContentProvider!!
        provider.query(uri("metadata"), null, null, null, null)!!.close()
        provider.query(uri("stickers", "p"), null, null, null, null)!!.close()
        provider.openFile(uri("stickers_asset", "p", "A1.opus"), "r")!!.close()
        assertNull(provider.openFile(uri("stickers_asset", "p", "B1.opus"), "r"))
        assertNull(provider.openFile(uri("stickers_asset", "p", "A1.opus"), "w"))

        val log = AccessLog.read(app)
        val lines = log.trim().lines().map { it.substringAfter("  ") }
        assertEquals(
            listOf(
                "(aplikasi tidak dikenal)  baca daftar  /metadata  (1 baris)",
                "(aplikasi tidak dikenal)  baca daftar  /stickers/p  (3 baris)",
                "(aplikasi tidak dikenal)  buka file  /stickers_asset/p/A1.opus  (10765 byte)",
                "(aplikasi tidak dikenal)  buka file  /stickers_asset/p/B1.opus  (DITOLAK: bukan file paket itu)",
                "(aplikasi tidak dikenal)  buka file  /stickers_asset/p/A1.opus  (DITOLAK: hanya boleh dibaca, yang diminta \"w\")",
            ),
            lines,
        )

        AccessLog.clear(app)
        assertEquals("", AccessLog.read(app))
        AccessLog.add(app, "com.whatsapp", "buka file  /stickers_asset/p/A1.opus  (10765 byte)")
        AccessLog.add(app, "com.whatsapp.w4b", "baca daftar  /metadata  (1 baris)")
        AccessLog.add(app, "com.example.other", "baca daftar  /metadata  (1 baris)")
        assertTrue(AccessLog.read(app), AccessLog.read(app).contains("  WhatsApp  buka file  /stickers_asset/p/A1.opus  (10765 byte)\n"))
        assertTrue(AccessLog.read(app), AccessLog.read(app).contains("  WA Business  baca daftar  /metadata  (1 baris)\n"))
        assertTrue(AccessLog.read(app), AccessLog.read(app).contains("  com.example.other  baca daftar  /metadata  (1 baris)\n"))
    }
}
