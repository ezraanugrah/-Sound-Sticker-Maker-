package com.soundstickermaker.exportproof

import android.content.Context
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * A record of every read another app makes from [StickerContentProvider]: who read, when, and which list or file.
 * It is how this test shows whether WhatsApp actually fetched the sound files, not only the pictures.
 * The file stays on the phone; the app has no internet permission.
 */
object AccessLog {
    private const val MAX_BYTES = 200_000
    private val time = SimpleDateFormat("dd/MM HH:mm:ss.SSS", Locale.US)

    private val quiet = ThreadLocal<Boolean>()

    private fun file(context: Context) = File(context.filesDir, "access.log")

    /**
     * Runs [block] without recording the reads it makes on this thread. The app's own file check reads through the
     * provider too, and that must never look like a read by WhatsApp.
     */
    fun <T> quietly(block: () -> T): T {
        quiet.set(true)
        try {
            return block()
        } finally {
            quiet.remove()
        }
    }

    @Synchronized
    fun add(context: Context, caller: String?, what: String) {
        if (quiet.get() == true || caller == context.packageName) return
        val file = file(context)
        if (file.length() > MAX_BYTES) file.writeText("(catatan lama dihapus karena terlalu panjang)\n")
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
        null -> "(tidak diketahui)"
        else -> caller
    }
}
