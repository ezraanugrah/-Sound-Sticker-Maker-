package com.soundstickermaker.app

import org.json.JSONArray
import org.json.JSONObject

/** The rule for every name that becomes part of a path: a pack identifier or a file name. */
object Names {
    /** Written next to a pack's files to describe it. Never a sticker file, never served. */
    const val PACK_JSON = "pack.json"

    private val SAFE = Regex("[A-Za-z0-9_.-]{1,128}")

    /** Letters, digits, "_", "." and "-" only, 1 to 128 characters, and nothing that could leave its folder. */
    fun isSafe(name: String) = SAFE.matches(name) && !name.contains("..") && name != "."

    fun isSafeFile(name: String) = isSafe(name) && name != PACK_JSON
}

class Sticker(
    val imageFile: String,
    val soundFile: String?,
    val emojis: List<String>,
    val accessibilityText: String,
)

/**
 * One sticker pack: what the web editor asks for in `syncPack`, and what is written to `pack.json` once the
 * files have passed the checks. The field names are those of `lib/bridge.ts`.
 */
class Pack(
    val identifier: String,
    val name: String,
    val publisher: String,
    val version: String,
    val trayFile: String,
    val stickers: List<Sticker>,
) {
    /** Every file the pack lists. Only these are stored, and only these are ever served. */
    val fileNames: Set<String>
        get() = LinkedHashSet<String>().apply {
            add(trayFile)
            for (sticker in stickers) {
                add(sticker.imageFile)
                sticker.soundFile?.let { add(it) }
            }
        }

    fun toJson(): JSONObject = JSONObject()
        .put("identifier", identifier)
        .put("name", name)
        .put("publisher", publisher)
        .put("version", version)
        .put("trayFile", trayFile)
        .put("stickers", JSONArray().apply {
            for (sticker in stickers) {
                put(
                    JSONObject()
                        .put("imageFile", sticker.imageFile)
                        .put("soundFile", sticker.soundFile ?: JSONObject.NULL)
                        .put("emojis", JSONArray(sticker.emojis))
                        .put("accessibilityText", sticker.accessibilityText)
                )
            }
        })

    companion object {
        /**
         * Reads a pack description without judging it: a missing field becomes empty, so that the checks can say
         * what is wrong in words instead of this failing on the first gap.
         */
        fun fromJson(json: JSONObject): Pack {
            val stickers = json.optJSONArray("stickers")
            return Pack(
                identifier = json.text("identifier"),
                name = json.text("name"),
                publisher = json.text("publisher"),
                version = json.text("version"),
                trayFile = json.text("trayFile"),
                stickers = (0 until (stickers?.length() ?: 0)).mapNotNull { stickers?.optJSONObject(it) }.map { s ->
                    val emojis = s.optJSONArray("emojis")
                    Sticker(
                        imageFile = s.text("imageFile"),
                        soundFile = if (s.isNull("soundFile")) null else s.text("soundFile"),
                        emojis = (0 until (emojis?.length() ?: 0)).map { if (emojis!!.isNull(it)) "" else emojis.optString(it) },
                        accessibilityText = s.text("accessibilityText"),
                    )
                },
            )
        }

        /** optString turns a JSON null into the word "null"; this does not. */
        private fun JSONObject.text(key: String): String = if (isNull(key)) "" else optString(key, "")
    }
}
