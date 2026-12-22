plugins {
    id("com.android.application")
}

android {
    namespace = "io.github.glennmichael123.cockpit"
    compileSdk = 36

    defaultConfig {
        applicationId = "io.github.glennmichael123.cockpit"
        // The car is expected to run Android 10. Similar BYD screens refuse apps made for newer than 33.
        minSdk = 29
        targetSdk = 33
        versionCode = 1
        versionName = "0.1"
    }

    lint {
        // Only matters on Google Play, and this app isn't there.
        disable += "ExpiredTargetSdkVersion"
    }
}

/** Puts the built screens inside the app. */
abstract class CopyScreens : DefaultTask() {
    @get:InputFiles
    abstract val built: ConfigurableFileCollection

    @get:Internal
    abstract val from: DirectoryProperty

    @get:OutputDirectory
    abstract val into: DirectoryProperty

    @get:Inject
    abstract val files: FileSystemOperations

    @TaskAction
    fun copy() {
        if (!from.file("index.html").get().asFile.exists()) {
            throw GradleException("The screens aren't built yet. Run `npm run build` in web-ui first.")
        }
        files.sync {
            from(this@CopyScreens.from)
            into(this@CopyScreens.into.dir("web"))
        }
    }
}

val copyScreens = tasks.register<CopyScreens>("copyScreens") {
    val dist = rootProject.layout.projectDirectory.dir("../web-ui/dist")
    from.set(dist)
    built.from(dist)
}

androidComponents.onVariants { variant ->
    variant.sources.assets?.addGeneratedSourceDirectory(copyScreens, CopyScreens::into)
}
