package com.soundstickermaker.exportproof

import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.content.UriMatcher
import android.content.res.AssetFileDescriptor
import android.database.Cursor
import android.database.MatrixCursor
import android.net.Uri
import android.os.ParcelFileDescriptor

/**
 * The provider WhatsApp reads sticker packs from. Routes, column names and MIME types follow WhatsApp's sample app
 * (github.com/WhatsApp/stickers, Android, StickerContentProvider.java as of 14 Dec 2026). Two differences:
 * files come from the app's private storage instead of APK assets, and every read is written to [AccessLog].
 */
class StickerContentProvider : ContentProvider() {

    companion object {
        const val AUTHORITY = BuildConfig.CONTENT_PROVIDER_AUTHORITY

        const val METADATA = "metadata"
        const val STICKERS = "stickers"
        const val STICKERS_ASSET = "stickers_asset"

        const val PACK_IDENTIFIER = "sticker_pack_identifier"
        const val PACK_NAME = "sticker_pack_name"
        const val PACK_PUBLISHER = "sticker_pack_publisher"
        const val PACK_ICON = "sticker_pack_icon"
        const val ANDROID_APP_DOWNLOAD_LINK = "android_play_store_link"
        const val IOS_APP_DOWNLOAD_LINK = "ios_app_download_link"
        const val PUBLISHER_EMAIL = "sticker_pack_publisher_email"
        const val PUBLISHER_WEBSITE = "sticker_pack_publisher_website"
        const val PRIVACY_POLICY_WEBSITE = "sticker_pack_privacy_policy_website"
        const val LICENSE_AGREEMENT_WEBSITE = "sticker_pack_license_agreement_website"
        const val IMAGE_DATA_VERSION = "image_data_version"
        const val AVOID_CACHE = "whatsapp_will_not_cache_stickers"
        const val ANIMATED_STICKER_PACK = "animated_sticker_pack"

        const val STICKER_FILE_NAME = "sticker_file_name"
        const val STICKER_EMOJI = "sticker_emoji"
        const val STICKER_ACCESSIBILITY_TEXT = "sticker_accessibility_text"
        const val STICKER_SOUND_FILE_NAME = "sticker_sound_file_name"

        private const val CODE_METADATA = 1
        private const val CODE_METADATA_SINGLE = 2
        private const val CODE_STICKERS = 3
        private const val CODE_ASSET = 4

        fun uri(vararg path: String): Uri =
            path.fold(Uri.Builder().scheme("content").authority(AUTHORITY)) { b, p -> b.appendPath(p) }.build()
    }

    private val matcher = UriMatcher(UriMatcher.NO_MATCH).apply {
        addURI(AUTHORITY, METADATA, CODE_METADATA)
        addURI(AUTHORITY, "$METADATA/*", CODE_METADATA_SINGLE)
        addURI(AUTHORITY, "$STICKERS/*", CODE_STICKERS)
        addURI(AUTHORITY, "$STICKERS_ASSET/*/*", CODE_ASSET)
    }

    override fun onCreate(): Boolean {
        val context = requireNotNull(context)
        check(AUTHORITY.startsWith(context.packageName)) { "authority must start with the package name" }
        return true
    }

    override fun query(
        uri: Uri,
        projection: Array<out String>?,
        selection: String?,
        selectionArgs: Array<out String>?,
        sortOrder: String?,
    ): Cursor {
        val context = requireNotNull(context)
        val packs = PackStore.packs(context)
        val cursor = when (matcher.match(uri)) {
            CODE_METADATA -> packCursor(packs)
            CODE_METADATA_SINGLE -> packCursor(packs.filter { it.identifier == uri.lastPathSegment })
            CODE_STICKERS -> stickerCursor(packs.firstOrNull { it.identifier == uri.lastPathSegment })
            else -> throw IllegalArgumentException("Unknown URI: $uri")
        }
        cursor.setNotificationUri(context.contentResolver, uri)
        log(context, "baca daftar  ${uri.path}  (${cursor.count} baris)")
        return cursor
    }

    private fun packCursor(packs: List<Pack>): MatrixCursor {
        val cursor = MatrixCursor(
            arrayOf(
                PACK_IDENTIFIER, PACK_NAME, PACK_PUBLISHER, PACK_ICON,
                ANDROID_APP_DOWNLOAD_LINK, IOS_APP_DOWNLOAD_LINK,
                PUBLISHER_EMAIL, PUBLISHER_WEBSITE, PRIVACY_POLICY_WEBSITE, LICENSE_AGREEMENT_WEBSITE,
                IMAGE_DATA_VERSION, AVOID_CACHE, ANIMATED_STICKER_PACK,
            )
        )
        for (pack in packs) {
            cursor.addRow(
                arrayOf<Any?>(
                    pack.identifier, pack.name, pack.publisher, pack.tray,
                    "", "",
                    "", "", "", "",
                    pack.version, 0, 1,
                )
            )
        }
        return cursor
    }

    private fun stickerCursor(pack: Pack?): MatrixCursor {
        val cursor = MatrixCursor(
            arrayOf(STICKER_FILE_NAME, STICKER_EMOJI, STICKER_ACCESSIBILITY_TEXT, STICKER_SOUND_FILE_NAME)
        )
        for (sticker in pack?.stickers.orEmpty()) {
            // A sticker without a sound returns null in the sound column, as the official sample does.
            cursor.addRow(arrayOf<Any?>(sticker.image, sticker.emojis.joinToString(","), sticker.text, sticker.sound))
        }
        return cursor
    }

    override fun openAssetFile(uri: Uri, mode: String): AssetFileDescriptor? {
        val file = storedFile(uri, mode) ?: return null
        val descriptor = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
        return AssetFileDescriptor(descriptor, 0, file.length())
    }

    override fun openFile(uri: Uri, mode: String): ParcelFileDescriptor? {
        val file = storedFile(uri, mode) ?: return null
        return ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
    }

    /** Only a file that the pack lists is ever served, so a crafted name cannot reach anything else. */
    private fun storedFile(uri: Uri, mode: String): java.io.File? {
        val context = requireNotNull(context)
        if (matcher.match(uri) != CODE_ASSET || mode != "r") return null
        val segments = uri.pathSegments
        if (segments.size != 3) return null
        val file = PackStore.file(context, segments[1], segments[2])
        log(context, "buka file    ${uri.path}  " + if (file != null) "(${file.length()} byte)" else "(DITOLAK: tidak terdaftar)")
        return file
    }

    override fun getType(uri: Uri): String? = when (matcher.match(uri)) {
        CODE_METADATA -> "vnd.android.cursor.dir/vnd.$AUTHORITY.$METADATA"
        CODE_METADATA_SINGLE -> "vnd.android.cursor.item/vnd.$AUTHORITY.$METADATA"
        CODE_STICKERS -> "vnd.android.cursor.dir/vnd.$AUTHORITY.$STICKERS"
        CODE_ASSET -> {
            val name = uri.lastPathSegment.orEmpty()
            when {
                name.endsWith(".png") -> "image/png"
                name.endsWith(".m4a") -> "audio/mp4"
                name.endsWith(".opus") -> "audio/ogg"
                else -> "image/webp"
            }
        }
        else -> throw IllegalArgumentException("Unknown URI: $uri")
    }

    private fun log(context: Context, what: String) {
        val caller = try {
            callingPackage
        } catch (e: SecurityException) {
            null
        }
        AccessLog.add(context, caller, what)
    }

    override fun insert(uri: Uri, values: ContentValues?): Uri? = throw UnsupportedOperationException("Not supported")

    override fun delete(uri: Uri, selection: String?, selectionArgs: Array<out String>?): Int =
        throw UnsupportedOperationException("Not supported")

    override fun update(uri: Uri, values: ContentValues?, selection: String?, selectionArgs: Array<out String>?): Int =
        throw UnsupportedOperationException("Not supported")
}
