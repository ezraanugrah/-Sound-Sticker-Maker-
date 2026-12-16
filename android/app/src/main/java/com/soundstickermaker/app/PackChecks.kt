package com.soundstickermaker.app

import java.io.File
import java.util.Locale

/**
 * Checks a pack and its files against WhatsApp's [Limits] before WhatsApp ever sees them.
 *
 * Passing here means the files are inside the published limits. It is not WhatsApp's answer: only WhatsApp
 * decides whether it accepts a pack.
 */
object PackChecks {

    /**
     * Every reason [pack] cannot be handed to WhatsApp, as sentences for the user; empty when there is none.
     * [file] gives the stored file for a name the pack lists, or null when there is no such file.
     */
    fun problems(pack: Pack, file: (String) -> File?): List<String> {
        val problems = ArrayList<String>()

        if (pack.identifier.isEmpty()) {
            problems += "The pack has no identifier."
        } else if (!Names.isSafe(pack.identifier)) {
            problems += "The pack identifier is not valid: use 1 to ${Limits.TEXT_MAX_CHARS} letters, digits, \"_\", \".\" or \"-\"."
        }
        // Without a usable identifier there is no folder to look in, so nothing else can be checked.
        if (problems.isNotEmpty()) return problems

        text(pack.name, "The pack name", problems)
        text(pack.publisher, "The publisher name", problems)
        text(pack.version, "The pack version", problems)

        tray(pack.trayFile, file, problems)

        val count = pack.stickers.size
        if (count !in Limits.STICKERS_MIN..Limits.STICKERS_MAX) {
            problems += "The pack has $count ${if (count == 1) "sticker" else "stickers"}; " +
                "WhatsApp needs ${Limits.STICKERS_MIN} to ${Limits.STICKERS_MAX}."
        }
        pack.stickers.forEachIndexed { index, sticker -> sticker(index + 1, sticker, file, problems) }
        return problems
    }

    private fun text(value: String, what: String, problems: MutableList<String>) {
        if (value.isBlank()) {
            problems += "$what is empty."
        } else if (value.length > Limits.TEXT_MAX_CHARS) {
            problems += "$what has ${value.length} characters; WhatsApp allows at most ${Limits.TEXT_MAX_CHARS}."
        }
    }

    private fun tray(name: String, file: (String) -> File?, problems: MutableList<String>) {
        val what = "The pack icon"
        val bytes = read(name, Limits.TRAY_MAX_BYTES, what, file, problems) ?: return
        val size = FileChecks.png(bytes)
        if (size == null) {
            problems += "$what is not a PNG picture."
        } else if (size.first !in Limits.TRAY_MIN_SIDE..Limits.TRAY_MAX_SIDE || size.second !in Limits.TRAY_MIN_SIDE..Limits.TRAY_MAX_SIDE) {
            problems += "$what is ${size.first} x ${size.second} pixels; each side must be " +
                "${Limits.TRAY_MIN_SIDE} to ${Limits.TRAY_MAX_SIDE} pixels."
        }
    }

    private fun sticker(number: Int, sticker: Sticker, file: (String) -> File?, problems: MutableList<String>) {
        val what = if (sticker.accessibilityText.isBlank()) "Sticker $number" else "Sticker $number (\"${sticker.accessibilityText}\")"

        val emojis = sticker.emojis
        if (emojis.size !in Limits.EMOJI_MIN..Limits.EMOJI_MAX) {
            problems += "$what has ${emojis.size} ${if (emojis.size == 1) "emoji" else "emojis"}; " +
                "WhatsApp needs ${Limits.EMOJI_MIN} to ${Limits.EMOJI_MAX}."
        } else if (emojis.any { it.isBlank() || it.contains(',') }) {
            // The provider hands emojis to WhatsApp as one comma-separated list.
            problems += "$what has an emoji that is empty or contains a comma."
        }

        val image = read(sticker.imageFile, Limits.ANIMATED_STICKER_MAX_BYTES, what, file, problems)
        if (image != null) {
            val info = FileChecks.webp(image)
            if (info == null) {
                problems += "$what is not an animated WebP picture."
            } else {
                if (info.width != Limits.STICKER_SIDE || info.height != Limits.STICKER_SIDE) {
                    problems += "$what is ${info.width} x ${info.height} pixels; it must be exactly " +
                        "${Limits.STICKER_SIDE} x ${Limits.STICKER_SIDE}."
                }
                if (info.frames <= 1) {
                    problems += "$what does not move: it has only one frame."
                }
                if (info.minFrameMs < Limits.FRAME_MIN_MS) {
                    problems += "$what has a frame shown for ${info.minFrameMs} ms; every frame must last at least ${Limits.FRAME_MIN_MS} ms."
                }
                if (info.totalMs > Limits.ANIMATION_MAX_MS) {
                    problems += "$what plays for ${seconds(info.totalMs.toLong())} seconds; WhatsApp allows at most " +
                        "${seconds(Limits.ANIMATION_MAX_MS.toLong())} seconds."
                }
            }
        }

        val soundName = sticker.soundFile ?: return
        val soundWhat = "The sound of ${what.replaceFirstChar { it.lowercase(Locale.US) }}"
        if (!soundName.endsWith(".opus")) {
            problems += "$soundWhat must be a file whose name ends in \".opus\"."
            return
        }
        val sound = read(soundName, Limits.SOUND_MAX_BYTES, soundWhat, file, problems) ?: return
        val ms = FileChecks.oggOpusMs(sound)
        if (ms == null) {
            problems += "$soundWhat is not an Ogg Opus sound."
        } else if (ms > Limits.SOUND_MAX_MS) {
            problems += "$soundWhat lasts ${seconds(ms)} seconds; WhatsApp allows at most ${seconds(Limits.SOUND_MAX_MS)} seconds."
        }
    }

    /** The bytes of a listed file, or null after noting why it cannot be used. Never reads a file that is too big. */
    private fun read(name: String, maxBytes: Int, what: String, file: (String) -> File?, problems: MutableList<String>): ByteArray? {
        if (!Names.isSafeFile(name)) {
            problems += "$what has no usable file name."
            return null
        }
        val stored = file(name)
        if (stored == null || !stored.isFile) {
            problems += "$what was not received by the app (file $name)."
            return null
        }
        val length = stored.length()
        if (length > maxBytes) {
            problems += "$what is ${kilobytes(length)} KB; WhatsApp allows at most ${maxBytes / 1024} KB."
            return null
        }
        return stored.readBytes()
    }

    /** Rounded up, so a file one byte over a limit never reads as being exactly on it. */
    private fun kilobytes(bytes: Long) = (bytes + 1023) / 1024

    /** To the millisecond, so 10.004 seconds never reads as the 10 it is being compared with. */
    private fun seconds(ms: Long): String =
        String.format(Locale.US, "%d.%03d", ms / 1000, ms % 1000).trimEnd('0').trimEnd('.')
}
