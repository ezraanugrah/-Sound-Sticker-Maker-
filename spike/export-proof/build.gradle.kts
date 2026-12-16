// Throwaway test app (Phase 1b).
// Kotlin is compiled by the Android Gradle Plugin's built-in Kotlin support; declaring the Kotlin plugin here
// (not applying it) sets the Kotlin version it uses.
plugins {
    id("com.android.application") version "9.5.3" apply false
    id("org.jetbrains.kotlin.jvm") version "2.5.0" apply false
}
