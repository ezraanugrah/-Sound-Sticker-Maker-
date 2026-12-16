package com.soundstickermaker.app

import android.content.Context
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.util.concurrent.locks.ReentrantReadWriteLock
import kotlin.concurrent.read
import kotlin.concurrent.write

/**
 * Where sticker packs live on the phone, in the app's private storage:
 *
 *     files/staging/<identifier>/<name>   files as they arrive from the editor, not yet checked
 *     files/packs/<identifier>/<name>     packs that passed the checks; the only place WhatsApp is served from
 *     files/packs/<identifier>/pack.json  what that pack is and which files belong to it
 *     files/packs-swap/                   a pack being replaced, for the moment the swap takes
 *
 * Nothing is cached: every question is answered from storage as it is at that moment.
 * The plugin and [StickerContentProvider] each make their own instance; the locks are shared by all of them.
 */
class PackRepository(context: Context) {

    private val app: Context = context.applicationContext ?: context

    private val packsDir get() = File(app.filesDir, "packs")
    private val stagingDir get() = File(app.filesDir, "staging")
    private val incomingDir get() = File(app.filesDir, "packs-swap/new")
    private val outgoingDir get() = File(app.filesDir, "packs-swap/old")

    /** Stores one file from the editor in the staging area. Nothing staged is visible to WhatsApp. */
    fun stage(identifier: String, name: String, data: ByteArray) {
        require(Names.isSafe(identifier)) { "The pack identifier is not valid." }
        require(Names.isSafeFile(name)) { "The file name is not valid." }
        synchronized(CHANGES) {
            val dir = File(stagingDir, identifier)
            if (!dir.isDirectory && !dir.mkdirs()) throw IOException("Could not create the staging folder.")
            // Written under a name no staged file can have ("~" is not allowed in one), then renamed, so a write
            // that is cut short never leaves half a file under the real name.
            val partial = File(dir, "$name~")
            partial.writeBytes(data)
            val target = File(dir, name)
            if (!partial.renameTo(target)) {
                partial.delete()
                throw IOException("Could not store the file.")
            }
        }
    }

    /**
     * Checks the staged files of [pack] and, only if nothing is wrong, makes them the pack WhatsApp can read.
     * Returns what is wrong; when that list is not empty, a version synced earlier is left exactly as it was.
     */
    fun sync(pack: Pack): List<String> {
        val problems = synchronized(CHANGES) { replace(pack) }
        if (problems.isEmpty()) notifyChanged(pack.identifier)
        return problems
    }

    private fun replace(pack: Pack): List<String> {
        val staged = File(stagingDir, pack.identifier)
        val problems = PackChecks.problems(pack) { name -> File(staged, name).takeIf { it.isFile } }
        if (problems.isNotEmpty()) return problems

        val id = pack.identifier
        val incoming = File(incomingDir, id)
        val outgoing = File(outgoingDir, id)
        val current = File(packsDir, id)
        try {
            incoming.deleteRecursively()
            outgoing.deleteRecursively()
            if (!incoming.mkdirs() || !outgoingDir.isDirectory && !outgoingDir.mkdirs() || !packsDir.isDirectory && !packsDir.mkdirs()) {
                throw IOException("could not create the pack folder")
            }
            // Only the files the pack lists are taken; anything else left in staging never becomes servable.
            for (name in pack.fileNames) File(staged, name).copyTo(File(incoming, name), overwrite = true)
            File(incoming, Names.PACK_JSON).writeText(pack.toJson().toString())

            // The new folder is complete before the old one is touched, and readers are held off for the two
            // renames, so WhatsApp sees either the whole old pack or the whole new one.
            LOCK.write {
                if (current.exists() && !current.renameTo(outgoing)) throw IOException("could not set the old pack aside")
                if (!incoming.renameTo(current)) {
                    outgoing.renameTo(current)
                    throw IOException("could not put the new pack in place")
                }
            }
        } catch (e: IOException) {
            incoming.deleteRecursively()
            return listOf("The pack could not be saved on this phone (${e.message ?: "storage error"}).")
        }
        outgoing.deleteRecursively()
        staged.deleteRecursively()
        return emptyList()
    }

    /** Deletes a pack and anything staged for it. WhatsApp keeps its own copy until the user removes it there. */
    fun remove(identifier: String) {
        require(Names.isSafe(identifier)) { "The pack identifier is not valid." }
        synchronized(CHANGES) {
            LOCK.write { File(packsDir, identifier).deleteRecursively() }
            File(stagingDir, identifier).deleteRecursively()
            File(incomingDir, identifier).deleteRecursively()
            File(outgoingDir, identifier).deleteRecursively()
        }
        notifyChanged(identifier)
    }

    /** Every stored pack, read from storage now. */
    fun packs(): List<Pack> = LOCK.read {
        packsDir.listFiles().orEmpty().filter { it.isDirectory }.sortedBy { it.name }.mapNotNull { read(it) }
    }

    fun pack(identifier: String): Pack? = LOCK.read {
        if (Names.isSafe(identifier)) read(File(packsDir, identifier)) else null
    }

    /**
     * Runs [block] on the stored file [name] of pack [identifier], or returns null when the pack does not list
     * that name. A crafted name can therefore reach nothing but a pack's own files. The pack cannot be swapped
     * or removed while [block] runs.
     */
    fun <T> withFile(identifier: String, name: String, block: (File) -> T): T? {
        if (!Names.isSafe(identifier) || !Names.isSafeFile(name)) return null
        return LOCK.read {
            val dir = File(packsDir, identifier)
            val file = File(dir, name)
            if (read(dir)?.fileNames?.contains(name) == true && file.isFile) block(file) else null
        }
    }

    /**
     * Puts back a pack whose replacement was cut short (the app was killed between the two renames of [sync]),
     * and clears what such a moment leaves behind. Called once when the app's process starts.
     */
    fun recover() {
        synchronized(CHANGES) {
            LOCK.write {
                for (old in outgoingDir.listFiles().orEmpty()) {
                    val current = File(packsDir, old.name)
                    val restored = !current.exists() && (packsDir.isDirectory || packsDir.mkdirs()) && old.renameTo(current)
                    if (!restored) old.deleteRecursively()
                }
                incomingDir.deleteRecursively()
            }
        }
    }

    private fun read(dir: File): Pack? = try {
        val pack = Pack.fromJson(JSONObject(File(dir, Names.PACK_JSON).readText()))
        pack.takeIf { it.identifier == dir.name && Names.isSafe(it.identifier) }
    } catch (e: Exception) {
        // A folder without a readable pack.json is not a pack.
        null
    }

    /** Tells anyone watching the provider (WhatsApp) that this pack's list and stickers may have changed. */
    private fun notifyChanged(identifier: String) {
        val resolver = app.contentResolver
        resolver.notifyChange(StickerContentProvider.uri(app, StickerContentProvider.METADATA), null)
        resolver.notifyChange(StickerContentProvider.uri(app, StickerContentProvider.METADATA, identifier), null)
        resolver.notifyChange(StickerContentProvider.uri(app, StickerContentProvider.STICKERS, identifier), null)
    }

    private companion object {
        /** One change (stage, sync, remove) at a time, across every instance. */
        val CHANGES = Any()

        /** Readers share it; only the instant a pack folder is swapped or deleted takes it alone. */
        val LOCK = ReentrantReadWriteLock()
    }
}
