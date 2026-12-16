package com.soundstickermaker.app

import android.content.Context
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * A record of every read another app makes from [StickerContentProvider]: who read, when, and which list or file.
 * It shows whether WhatsApp actually fetched the sound files, not only the pictures.
 * The file stays on the phone; the app has no internet permission.
 */
object AccessLog {
    private const val MAX_BYTES = 200_000
    private val time = SimpleDateFormat("dd/MM HH:mm:ss.SSS", Locale.US)

    private fun file(context: Context) = File(context.filesDir, "access.log")

    /** Records a read by [caller]. Reads the app makes from its own provider are not WhatsApp's and are left out. */
    @Synchronized
    fun add(context: Context, caller: String?, what: String) {
        if (caller == context.packageName) return
        val file = file(context)
        if (file.length() > MAX_BYTES) file.writeText("(catatan lama dihapus karena catatan sudah terlalu panjang)\n")
        file.appendText("${time.format(Date())}  ${label(caller)}  $what\n")
    }

    @Synchronized
    fun read(context: Context): String = file(context).takeIf { it.isFile }?.readText().orEmpty()

    @Synchronized
    fun clear(context: Context) {
        file(context).delete()
    }

    private fun label(caller: String?) = when (caller) {
        WhatsApp.CONSUMER -> "WhatsApp"
        WhatsApp.BUSINESS -> "WA Business"
        null -> "(aplikasi tidak dikenal)"
        else -> caller
    }
}
