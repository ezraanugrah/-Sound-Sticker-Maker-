plugins {
    id("com.android.application")
}

val appId = "com.soundstickermaker.exportproof"
// WhatsApp requires the provider authority to start with the app's package name.
val providerAuthority = "$appId.stickercontentprovider"

android {
    namespace = appId
    compileSdk = 36

    defaultConfig {
        applicationId = appId
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "0.1"
        manifestPlaceholders["contentProviderAuthority"] = providerAuthority
        buildConfigField("String", "CONTENT_PROVIDER_AUTHORITY", "\"$providerAuthority\"")
    }

    buildFeatures {
        buildConfig = true
    }

    testOptions {
        unitTests.isIncludeAndroidResources = true
    }

    // The test files are served as they are; never let the build recompress them.
    androidResources {
        noCompress += listOf("webp", "opus", "png")
    }
}

// The app itself has no dependencies on purpose: Android framework classes only.
dependencies {
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.robolectric:robolectric:4.18.1")
}
