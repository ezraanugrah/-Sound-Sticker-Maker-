package com.soundstickermaker.app

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri

/**
 * Talking to WhatsApp the official way: is it installed, is it new enough, add a pack, was a pack added.
 * The action, extras and provider names are WhatsApp's own (github.com/WhatsApp/stickers) and must not change.
 */
object WhatsApp {
    const val CONSUMER = "com.whatsapp"
    const val BUSINESS = "com.whatsapp.w4b"
    val PACKAGES = listOf(CONSUMER, BUSINESS)

    const val ACTION_ENABLE_STICKER_PACK = "com.whatsapp.intent.action.ENABLE_STICKER_PACK"
    const val EXTRA_PACK_ID = "sticker_pack_id"
    const val EXTRA_PACK_AUTHORITY = "sticker_pack_authority"
    const val EXTRA_PACK_NAME = "sticker_pack_name"
    const val EXTRA_VALIDATION_ERROR = "validation_error"

    /** First WhatsApp for Android that reads sticker sounds (WhatsApp/stickers wiki, "Sticker Sounds"). */
    val MINIMUM_VERSION = listOf(2, 26, 48, 10)

    class Info(val installed: Boolean, val version: String?, val newEnough: Boolean)

    /** What came of asking WhatsApp to add a pack. [error] is only ever WhatsApp's own text. */
    class AddResult(val status: String, val error: String?)

    const val ADDED = "added"
    const val CANCELLED = "cancelled"
    const val REJECTED = "rejected"
    const val UNAVAILABLE = "unavailable"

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

    fun addPackIntent(identifier: String, name: String, authority: String, pkg: String): Intent =
        Intent(ACTION_ENABLE_STICKER_PACK)
            .putExtra(EXTRA_PACK_ID, identifier)
            .putExtra(EXTRA_PACK_AUTHORITY, authority)
            .putExtra(EXTRA_PACK_NAME, name)
            .setPackage(pkg)

    /**
     * Turns the result of WhatsApp's add-pack screen into the app's answer. Only RESULT_OK ever means "added";
     * a reason given by WhatsApp is passed on word for word.
     */
    fun addResult(resultCode: Int, validationError: String?): AddResult = when {
        resultCode == Activity.RESULT_OK -> AddResult(ADDED, null)
        validationError != null -> AddResult(REJECTED, validationError)
        else -> AddResult(CANCELLED, null)
    }

    /** WhatsApp could not be asked at all: not installed, or it has no screen for this request. */
    fun unavailable() = AddResult(UNAVAILABLE, null)

    /**
     * Asks WhatsApp itself whether it holds this pack. Returns null when WhatsApp does not answer, which is
     * different from "no".
     */
    fun isPackAdded(context: Context, pkg: String, identifier: String): Boolean? {
        val authority = "$pkg.provider.sticker_whitelist_check"
        if (context.packageManager.resolveContentProvider(authority, 0) == null) return null
        val uri = Uri.Builder().scheme("content").authority(authority).appendPath("is_whitelisted")
            .appendQueryParameter("authority", StickerContentProvider.authority(context))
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
