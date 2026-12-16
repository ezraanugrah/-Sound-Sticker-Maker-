package com.soundstickermaker.app

import android.app.Application
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config

/**
 * Reads the merged manifest, the one that goes into the APK with every library's entries added, and checks the
 * promises it has to keep.
 */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class ManifestTest {

    private val app: Application get() = RuntimeEnvironment.getApplication()

    @Test
    fun theAppAsksForNoNetworkPermission() {
        assertEquals("com.soundstickermaker.app", app.packageName)
        val requested = app.packageManager.getPackageInfo(app.packageName, PackageManager.GET_PERMISSIONS).requestedPermissions.orEmpty().toList()
        for (permission in listOf(
            "android.permission.INTERNET",
            "android.permission.ACCESS_NETWORK_STATE",
            "android.permission.ACCESS_WIFI_STATE",
            "android.permission.CHANGE_NETWORK_STATE",
            "android.permission.CHANGE_WIFI_STATE",
        )) {
            assertFalse("$permission is requested: $requested", permission in requested)
        }
        // Nothing is requested except, at most, the private marker AndroidX adds under the app's own name.
        assertTrue(requested.toString(), requested.all { it.startsWith("com.soundstickermaker.app.") })
    }

    @Test
    fun theStickerProviderIsExportedToWhatsAppOnly() {
        val provider = app.packageManager.resolveContentProvider("com.soundstickermaker.app.stickercontentprovider", 0)
        assertNotNull(provider)
        assertEquals(StickerContentProvider::class.java.name, provider!!.name)
        assertEquals(StickerContentProvider.authority(app), provider.authority)
        assertTrue(provider.exported)
        assertTrue(provider.enabled)
        assertEquals("com.whatsapp.sticker.READ", provider.readPermission)
        assertFalse(provider.grantUriPermissions)

        // Capacitor's own file provider is still there, and still private.
        val files = app.packageManager.resolveContentProvider("com.soundstickermaker.app.fileprovider", 0)
        assertNotNull(files)
        assertFalse(files!!.exported)
    }

    @Test
    fun backupIsOffAndTheNameIsRight() {
        val info = app.applicationInfo
        assertEquals(0, info.flags and ApplicationInfo.FLAG_ALLOW_BACKUP)
        assertEquals("Sound Sticker Maker", app.packageManager.getApplicationLabel(info).toString())
    }
}
