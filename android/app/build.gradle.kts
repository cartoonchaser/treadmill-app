plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}
android {
    namespace = "io.github.cartoonchaser.trailpad"
    compileSdk = 36
    defaultConfig {
        applicationId = "io.github.cartoonchaser.trailpad"
        minSdk = 26
        targetSdk = 34
        versionCode = (project.findProperty("buildNumber") as String?)?.toInt() ?: 1
        versionName = "1.$versionCode"
    }
    signingConfigs {
        // A fixed key, so each new build installs over the last one. For personal use, not for an app store.
        create("own") {
            storeFile = file("trailpad.p12")
            storeType = "pkcs12"
            storePassword = "trailpad"
            keyAlias = "trailpad"
            keyPassword = "trailpad"
        }
    }
    buildTypes { release { isMinifyEnabled = false; signingConfig = signingConfigs.getByName("own") } }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    lint { checkReleaseBuilds = false; abortOnError = false }
}
kotlin { jvmToolchain(17) }
dependencies {
    implementation("androidx.activity:activity-ktx:1.10.1")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.9.1")
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("androidx.health.connect:connect-client:1.1.0")
}
