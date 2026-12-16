package com.soundstickermaker.exportproof

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri

/** Talking to WhatsApp the official way: is it installed, is it new enough, add a pack, was a pack added. */
object WhatsApp {
    const val CONSUMER = "com.whatsapp"
    const val BUSINESS = "com.whatsapp.w4b"

    /** First WhatsApp for Android that reads sticker sounds (WhatsApp/stickers wiki, "Sticker Sounds"). */
    val MINIMUM_VERSION = listOf(2, 26, 48, 10)

    class Info(val installed: Boolean, val version: String?, val newEnough: Boolean)

    fun label(pkg: String) = if (pkg == BUSINESS) "WhatsApp Business" else "WhatsApp"

    fun info(context: Context, pkg: String): Info = try {
        val info = context.packageManager.getPackageInfo(pkg, 0)
        if (info.applicationInfo?.enabled == false) {
            Info(false, null, false)
        } else {
            Info(true, info.versionName, isNewEnough(info.versionName))
        }
    } catch (e: PackageManager.NameNotFoundException) {
        Info(false, null, false)
    }

    fun isNewEnough(version: String?): Boolean {
        val parts = version.orEmpty().split('.').map { part -> part.takeWhile { it.isDigit() }.toIntOrNull() ?: 0 }
        for (i in MINIMUM_VERSION.indices) {
            val have = parts.getOrElse(i) { 0 }
            if (have != MINIMUM_VERSION[i]) return have > MINIMUM_VERSION[i]
        }
        return true
    }

    fun addPackIntent(pack: Pack, pkg: String): Intent =
        Intent("com.whatsapp.intent.action.ENABLE_STICKER_PACK")
            .putExtra("sticker_pack_id", pack.identifier)
            .putExtra("sticker_pack_authority", StickerContentProvider.AUTHORITY)
            .putExtra("sticker_pack_name", pack.name)
            .setPackage(pkg)

    /**
     * Asks WhatsApp itself whether it holds this pack. Returns null when WhatsApp does not answer, which is
     * different from "no".
     */
    fun isPackAdded(context: Context, pkg: String, identifier: String): Boolean? {
        val authority = "$pkg.provider.sticker_whitelist_check"
        if (context.packageManager.resolveContentProvider(authority, 0) == null) return null
        val uri = Uri.Builder().scheme("content").authority(authority).appendPath("is_whitelisted")
            .appendQueryParameter("authority", StickerContentProvider.AUTHORITY)
            .appendQueryParameter("identifier", identifier)
            .build()
        return try {
            context.contentResolver.query(uri, null, null, null, null)?.use { cursor ->
                if (cursor.moveToFirst()) cursor.getInt(cursor.getColumnIndexOrThrow("result")) == 1 else null
            }
        } catch (e: Exception) {
            null
        }
    }
}
