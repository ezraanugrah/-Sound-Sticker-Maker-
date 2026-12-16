package com.soundstickermaker.app

import android.content.ActivityNotFoundException
import androidx.activity.result.ActivityResult
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import org.json.JSONObject
import java.util.Base64

/**
 * The native half of `lib/bridge.ts`: the method names, option names and result shapes are that file's
 * `StickerExportPlugin` interface.
 *
 * It only translates between the web editor and the classes that do the work ([PackRepository], [WhatsApp],
 * [Downloads], [AccessLog]). Capacitor runs plugin methods on its own background thread, so the file work here
 * never blocks the screen.
 */
@CapacitorPlugin(name = "StickerExport")
class StickerExportPlugin : Plugin() {

    private val packs: PackRepository by lazy { PackRepository(context) }

    @PluginMethod
    fun getWhatsAppInfo(call: PluginCall) = answer(call) {
        val apps = JSArray()
        for (pkg in WhatsApp.PACKAGES) {
            val info = WhatsApp.info(context, pkg)
            apps.put(
                JSObject()
                    .put("package", pkg)
                    .put("label", WhatsApp.label(pkg))
                    .put("installed", info.installed)
                    .put("version", info.version ?: JSONObject.NULL)
                    .put("newEnough", info.newEnough)
            )
        }
        JSObject().put("apps", apps)
    }

    @PluginMethod
    fun writeFile(call: PluginCall) = answer(call) {
        packs.stage(call.getString("identifier").orEmpty(), call.getString("name").orEmpty(), bytes(call))
        null
    }

    @PluginMethod
    fun syncPack(call: PluginCall) = answer(call) {
        val problems = packs.sync(Pack.fromJson(call.data))
        JSObject().put("problems", JSArray(problems))
    }

    @PluginMethod
    fun addToWhatsApp(call: PluginCall) {
        try {
            val pkg = call.getString("package").orEmpty()
            if (pkg !in WhatsApp.PACKAGES) return call.reject("Unknown WhatsApp package: $pkg")
            val pack = packs.pack(call.getString("identifier").orEmpty())
                ?: return call.reject("This pack has not been prepared for WhatsApp yet.")
            if (!WhatsApp.info(context, pkg).installed) return call.resolve(result(WhatsApp.unavailable()))

            val intent = WhatsApp.addPackIntent(pack.identifier, pack.name, StickerContentProvider.authority(context), pkg)
            activity.runOnUiThread {
                try {
                    startActivityForResult(call, intent, "onAddToWhatsAppResult")
                } catch (e: ActivityNotFoundException) {
                    call.resolve(result(WhatsApp.unavailable()))
                } catch (e: SecurityException) {
                    // WhatsApp is there but does not let this app open its add-pack screen.
                    call.resolve(result(WhatsApp.unavailable()))
                } catch (e: Exception) {
                    call.reject("WhatsApp could not be opened.", e)
                }
            }
        } catch (e: Exception) {
            call.reject(e.message ?: "WhatsApp could not be opened.", e)
        }
    }

    /** WhatsApp's answer to [addToWhatsApp], passed on as it is. */
    @ActivityCallback
    fun onAddToWhatsAppResult(call: PluginCall?, activityResult: ActivityResult) {
        if (call == null) return
        val reason = activityResult.data?.getStringExtra(WhatsApp.EXTRA_VALIDATION_ERROR)
        call.resolve(result(WhatsApp.addResult(activityResult.resultCode, reason)))
    }

    @PluginMethod
    fun getPackStatus(call: PluginCall) = answer(call) {
        val identifier = call.getString("identifier").orEmpty()
        val statuses = JSArray()
        for (pkg in WhatsApp.PACKAGES) {
            if (!WhatsApp.info(context, pkg).installed) continue
            statuses.put(
                JSObject()
                    .put("package", pkg)
                    .put("added", WhatsApp.isPackAdded(context, pkg, identifier) ?: JSONObject.NULL)
            )
        }
        JSObject().put("statuses", statuses)
    }

    @PluginMethod
    fun removePack(call: PluginCall) = answer(call) {
        packs.remove(call.getString("identifier").orEmpty())
        null
    }

    @PluginMethod
    fun saveToDownloads(call: PluginCall) = answer(call) {
        val saved = Downloads.save(context, call.getString("name").orEmpty(), call.getString("mimeType").orEmpty(), bytes(call))
        JSObject().put("saved", saved.saved).put("reason", saved.reason ?: JSONObject.NULL)
    }

    @PluginMethod
    fun getAccessLog(call: PluginCall) = answer(call) {
        JSObject().put("text", AccessLog.read(context))
    }

    @PluginMethod
    fun clearAccessLog(call: PluginCall) = answer(call) {
        AccessLog.clear(context)
        null
    }

    /**
     * The file a call carries in "data": base64 without a prefix. Decoded strictly, so that a data-URL prefix or
     * any other stray character is refused here instead of quietly becoming a damaged file.
     */
    private fun bytes(call: PluginCall): ByteArray = try {
        Base64.getDecoder().decode(call.getString("data").orEmpty())
    } catch (e: IllegalArgumentException) {
        throw IllegalArgumentException("The file data is not valid base64.")
    }

    private fun result(result: WhatsApp.AddResult): JSObject =
        JSObject().put("status", result.status).put("error", result.error ?: JSONObject.NULL)

    /**
     * Resolves [call] with what [block] returns (nothing when that is null) and turns any failure into a rejected
     * promise. An exception that escaped a plugin method would stop the whole app.
     */
    private inline fun answer(call: PluginCall, block: () -> JSObject?) {
        try {
            val data = block()
            if (data == null) call.resolve() else call.resolve(data)
        } catch (e: IllegalArgumentException) {
            call.reject(e.message ?: "The request is not valid.")
        } catch (e: Exception) {
            call.reject(e.message ?: e.javaClass.simpleName, e)
        }
    }
}
