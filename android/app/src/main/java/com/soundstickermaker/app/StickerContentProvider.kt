package com.soundstickermaker.app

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
 * (github.com/WhatsApp/stickers, Android, StickerContentProvider.java as of 14 Dec 2026). Three differences:
 * the packs are whatever [PackRepository] holds at the moment of each read, files come from the app's private
 * storage instead of APK assets, and every read by another app is written to [AccessLog].
 */
class StickerContentProvider : ContentProvider() {

    companion object {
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

        /** The same value as android:authorities in the manifest. WhatsApp requires it to start with the package name. */
        fun authority(context: Context): String = context.packageName + ".stickercontentprovider"

        fun uri(context: Context, vararg path: String): Uri =
            path.fold(Uri.Builder().scheme("content").authority(authority(context))) { b, p -> b.appendPath(p) }.build()
    }

    private lateinit var authority: String
    private lateinit var matcher: UriMatcher
    private lateinit var packs: PackRepository

    override fun onCreate(): Boolean {
        val context = requireNotNull(context)
        authority = authority(context)
        matcher = UriMatcher(UriMatcher.NO_MATCH).apply {
            addURI(authority, METADATA, CODE_METADATA)
            addURI(authority, "$METADATA/*", CODE_METADATA_SINGLE)
            addURI(authority, "$STICKERS/*", CODE_STICKERS)
            addURI(authority, "$STICKERS_ASSET/*/*", CODE_ASSET)
        }
        packs = PackRepository(context)
        packs.recover()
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
        val cursor = when (matcher.match(uri)) {
            CODE_METADATA -> packCursor(packs.packs())
            CODE_METADATA_SINGLE -> packCursor(listOfNotNull(packs.pack(uri.lastPathSegment.orEmpty())))
            CODE_STICKERS -> stickerCursor(packs.pack(uri.lastPathSegment.orEmpty()))
            else -> throw IllegalArgumentException("Unknown URI: $uri")
        }
        cursor.setNotificationUri(context.contentResolver, uri)
        log(context, "read list  ${uri.path}  (${cursor.count} ${if (cursor.count == 1) "row" else "rows"})")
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
                    pack.identifier, pack.name, pack.publisher, pack.trayFile,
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
            cursor.addRow(
                arrayOf<Any?>(sticker.imageFile, sticker.emojis.joinToString(","), sticker.accessibilityText, sticker.soundFile)
            )
        }
        return cursor
    }

    override fun openAssetFile(uri: Uri, mode: String): AssetFileDescriptor? =
        open(uri, mode)?.let { (descriptor, length) -> AssetFileDescriptor(descriptor, 0, length) }

    override fun openFile(uri: Uri, mode: String): ParcelFileDescriptor? = open(uri, mode)?.first

    /**
     * Opens a stored file for reading, with its length. Only a file that the pack's pack.json lists is ever
     * served, so a crafted name cannot reach anything else, and nothing can be written through the provider.
     */
    private fun open(uri: Uri, mode: String): Pair<ParcelFileDescriptor, Long>? {
        val context = requireNotNull(context)
        if (matcher.match(uri) != CODE_ASSET) return null
        if (mode != "r") {
            log(context, "open file  ${uri.path}  (REFUSED: read only, asked for \"$mode\")")
            return null
        }
        val segments = uri.pathSegments
        val opened = if (segments.size != 3) null else packs.withFile(segments[1], segments[2]) { file ->
            ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY) to file.length()
        }
        log(context, "open file  ${uri.path}  " + if (opened != null) "(${opened.second} bytes)" else "(REFUSED: not a file of that pack)")
        return opened
    }

    override fun getType(uri: Uri): String? = when (matcher.match(uri)) {
        CODE_METADATA -> "vnd.android.cursor.dir/vnd.$authority.$METADATA"
        CODE_METADATA_SINGLE -> "vnd.android.cursor.item/vnd.$authority.$METADATA"
        CODE_STICKERS -> "vnd.android.cursor.dir/vnd.$authority.$STICKERS"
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
