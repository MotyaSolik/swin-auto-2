plugins {
    id("com.android.application")
}

// Веб-версия игры (index.html + js/) копируется в assets приложения
val copyWeb by tasks.registering(Sync::class) {
    from(rootDir.parentFile) {
        include("index.html", "js/**", "assets/**")
    }
    into(layout.buildDirectory.dir("webassets"))
}

android {
    namespace = "com.swinauto.game"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.swinauto.two"
        minSdk = 24
        targetSdk = 35
        val vc: Int = (project.findProperty("versionCode") as String?)?.toIntOrNull() ?: 1
        versionCode = vc
        // $winAuto II: до 16 — 2.0.N, 17 — бета 2.1, дальше 2.1.N, 20 — релиз 2.2
        versionName = if (vc >= 22) (if (vc == 22) "2.3" else "2.3." + (vc - 22)) else if (vc >= 20) (if (vc == 20) "2.2" else "2.2." + (vc - 20)) else if (vc >= 17) (if (vc == 17) "2.1" else "2.1." + (vc - 17)) else "2.0." + vc
    }

    // Постоянный ключ подписи берётся из секретов GitHub (см. README).
    // Без него (локальная сборка) APK подписывается отладочным ключом.
    val keyFile = rootProject.file("swinauto2.keystore")
    val keyPass = System.getenv("KEYSTORE_PASSWORD")
    val hasKey = keyFile.exists() && !keyPass.isNullOrEmpty()
    signingConfigs {
        create("swin") {
            storeFile = keyFile
            storePassword = keyPass
            keyAlias = "swin2"
            keyPassword = keyPass
        }
    }

    sourceSets["main"].assets.srcDir(layout.buildDirectory.dir("webassets"))

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName(if (hasKey) "swin" else "debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

tasks.named("preBuild") { dependsOn(copyWeb) }
