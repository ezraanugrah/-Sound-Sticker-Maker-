package com.soundstickermaker.app

import android.content.ContentValues
import android.content.Context
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.annotation.RequiresApi

/** Saves a file the user asked to keep into the phone's Downloads folder, without asking for any permission. */
object Downloads {
    const val FOLDER = "Sound Sticker Maker"

    class Result(val saved: Boolean, val reason: String?)

    fun save(context: Context, name: String, mimeType: String, data: ByteArray): Result {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            // Before Android 10 writing to Downloads needs the storage permission, which this app does not ask for.
            return Result(false, "Saving to the Downloads folder needs Android 10 or newer.")
        }
        return try {
            insert(context, fileName(name), mimeType.ifBlank { "application/octet-stream" }, data)
            Result(true, null)
        } catch (e: Exception) {
            Result(false, "The file could not be saved to the Downloads folder (${e.message ?: e.javaClass.simpleName}).")
        }
    }

    @RequiresApi(Build.VERSION_CODES.Q)
    private fun insert(context: Context, name: String, mimeType: String, data: ByteArray) {
        val resolver = context.contentResolver
        val values = ContentValues().apply {
            put(MediaStore.Downloads.DISPLAY_NAME, name)
            put(MediaStore.Downloads.MIME_TYPE, mimeType)
            put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/" + FOLDER)
            // Hidden from other apps until every byte is written.
            put(MediaStore.Downloads.IS_PENDING, 1)
        }
        val collection = MediaStore.Downloads.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
        val uri = resolver.insert(collection, values) ?: throw IllegalStateException("the phone refused the new file")
        try {
            val stream = resolver.openOutputStream(uri) ?: throw IllegalStateException("the new file could not be opened")
            stream.use { it.write(data) }
            resolver.update(uri, ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }, null, null)
        } catch (e: Exception) {
            // Do not leave a half-written file behind.
            try {
                resolver.delete(uri, null, null)
            } catch (ignored: Exception) {
            }
            throw e
        }
    }

    /** A name that is safe as a single file name: no folders, no characters a file system refuses. */
    fun fileName(name: String): String {
        val cleaned = name.map { if (it.code < 0x20 || it in "/\\:*?\"<>|") '_' else it }.joinToString("").trim().trimStart('.')
        if (cleaned.isBlank()) return "sound-sticker"
        if (cleaned.length <= MAX_NAME_CHARS) return cleaned
        // Too long: shorten the front part and keep the extension, which is what tells apps the file type.
        val dot = cleaned.lastIndexOf('.')
        val extension = if (dot > 0 && cleaned.length - dot <= 10) cleaned.substring(dot) else ""
        return cleaned.take(MAX_NAME_CHARS - extension.length) + extension
    }

    private const val MAX_NAME_CHARS = 120
}
