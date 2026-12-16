package com.soundstickermaker.exportproof

import android.content.Context
import org.json.JSONObject
import java.io.File

class StickerItem(
    val image: String,
    val sound: String?,
    val emojis: List<String>,
    val text: String,
)

class Pack(
    val identifier: String,
    val name: String,
    val publisher: String,
    /** Folder under assets/packs the files are copied from. */
    val dir: String,
    val tray: String,
    val version: String,
    val note: String,
    val stickers: List<StickerItem>,
) {
    val fileNames: List<String>
        get() = listOf(tray) + stickers.flatMap { listOfNotNull(it.image, it.sound) }
}

/**
 * The packs of this test app.
 *
 * The files are copied out of the APK into the app's private storage and served from there. The real app will
 * create its stickers at run time, so they can never come from APK assets: this proves the storage route.
 */
object PackStore {
    private var cached: List<Pack>? = null

    /** The packs, with their files guaranteed to be in app storage. */
    @Synchronized
    fun packs(context: Context): List<Pack> {
        val app = context.applicationContext
        val list = cached ?: read(app).also { cached = it }
        install(app, list)
        return list
    }

    private fun read(app: Context): List<Pack> {
        val json = JSONObject(app.assets.open("packs.json").bufferedReader().use { it.readText() })
        val array = json.getJSONArray("packs")
        return (0 until array.length()).map { i ->
            val p = array.getJSONObject(i)
            val stickers = p.getJSONArray("stickers")
            Pack(
                identifier = p.getString("identifier"),
                name = p.getString("name"),
                publisher = p.getString("publisher"),
                dir = p.getString("dir"),
                tray = p.getString("tray"),
                version = p.getString("version"),
                note = p.getString("note"),
                stickers = (0 until stickers.length()).map { j ->
                    val s = stickers.getJSONObject(j)
                    val emojis = s.getJSONArray("emojis")
                    StickerItem(
                        image = s.getString("image"),
                        sound = if (s.has("sound")) s.getString("sound") else null,
                        emojis = (0 until emojis.length()).map { emojis.getString(it) },
                        text = s.getString("text"),
                    )
                },
            )
        }
    }

    fun dir(context: Context, pack: Pack): File = File(context.filesDir, "packs/${pack.identifier}")

    /** The stored file for [name] in pack [identifier], or null when the pack does not list that name. */
    fun file(context: Context, identifier: String, name: String): File? {
        val pack = packs(context).firstOrNull { it.identifier == identifier } ?: return null
        if (name !in pack.fileNames) return null
        return File(dir(context, pack), name).takeIf { it.isFile }
    }

    /** Copies the files out of the APK once per installed build; later calls only read a small marker file. */
    private fun install(app: Context, list: List<Pack>) {
        val stamp = app.packageManager.getPackageInfo(app.packageName, 0).lastUpdateTime.toString()
        val root = File(app.filesDir, "packs")
        val marker = File(root, ".installed")
        if (marker.isFile && marker.readText() == stamp) return
        root.deleteRecursively()
        for (pack in list) {
            val target = dir(app, pack).apply { mkdirs() }
            for (name in pack.fileNames) {
                app.assets.open("packs/${pack.dir}/$name").use { input ->
                    File(target, name).outputStream().use { input.copyTo(it) }
                }
            }
        }
        marker.writeText(stamp)
    }
}
