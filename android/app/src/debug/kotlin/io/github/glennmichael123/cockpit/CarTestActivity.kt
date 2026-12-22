package io.github.glennmichael123.cockpit

import android.annotation.SuppressLint
import android.app.Activity
import android.app.ActivityManager
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Typeface
import android.media.MediaMetadata
import android.media.session.MediaSessionManager
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.os.StatFs
import android.provider.Settings
import android.webkit.WebView
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.io.File
import kotlin.concurrent.thread

/**
 * Asks the car for each value once and shows the answer. Use it parked, in P. It only reads, and it never
 * asks for the VIN or the location.
 */
@SuppressLint("SetTextI18n")
class CarTestActivity : Activity() {
    private lateinit var text: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        text = TextView(this).apply {
            typeface = Typeface.MONOSPACE
            textSize = 16f
            setTextIsSelectable(true)
        }
        val again = Button(this).apply {
            this.text = "Check again"
            setOnClickListener { check() }
        }
        val music = Button(this).apply {
            this.text = "Allow music access"
            setOnClickListener {
                try {
                    startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
                } catch (e: RuntimeException) {
                    this.text = "This car hides the music access setting"
                }
            }
        }
        val split = Button(this).apply {
            this.text = "Try split screen"
            setOnClickListener {
                val asked = SplitScreen.open(this@CarTestActivity)
                postDelayed({ this.text = "Split screen: $asked, ${if (isInMultiWindowMode) "it works" else "but the screen didn't split"}" }, 4000)
            }
        }
        setContentView(ScrollView(this).apply {
            addView(LinearLayout(context).apply {
                orientation = LinearLayout.VERTICAL
                setPadding(32, 32, 32, 32)
                addView(again)
                addView(music)
                addView(split)
                addView(this@CarTestActivity.text)
            })
        })
        val missing = BydSdk.missingPermissions(this)
        if (missing.isNotEmpty()) requestPermissions(missing, 0)
        check()
    }

    override fun onRequestPermissionsResult(code: Int, permissions: Array<out String>, results: IntArray) = check()

    private fun check() {
        thread {
            val sdk = BydSdk(applicationContext)
            val report = (facts() + "" + permissions() + "" + PROBES.map { it.ask(sdk) } + "" + laneLines(sdk) + "" + players() + "" + maps()).joinToString("\n")
            val file = File(getExternalFilesDir(null), "car-test.txt").apply { writeText(report) }
            runOnUiThread { text.text = "$report\n\nSaved in ${file.path}" }
        }
    }

    private fun facts(): List<String> {
        val metrics = resources.displayMetrics
        val memory = ActivityManager.MemoryInfo().also { getSystemService(ActivityManager::class.java).getMemoryInfo(it) }
        val free = StatFs(Environment.getDataDirectory().path).availableBytes
        return listOf(
            "Android            ${Build.VERSION.RELEASE} (SDK ${Build.VERSION.SDK_INT})",
            "System             ${Build.DISPLAY}",
            "Space for the app  ${metrics.widthPixels} x ${metrics.heightPixels}, density ${metrics.density}",
            "WebView            ${WebView.getCurrentWebViewPackage()?.versionName ?: "none"}",
            "Memory             ${memory.totalMem / MB} MB, ${memory.availMem / MB} MB free",
            "Storage            ${free / MB} MB free",
        )
    }

    private fun permissions() = packageManager
        .getPackageInfo(packageName, PackageManager.GET_PERMISSIONS).requestedPermissions.orEmpty()
        .filter { "BYDAUTO" in it }
        .map { name ->
            val exists = try {
                packageManager.getPermissionInfo(name, 0)
                true
            } catch (_: PackageManager.NameNotFoundException) {
                false
            }
            val answer = when {
                !exists -> "doesn't exist here"
                checkSelfPermission(name) == PackageManager.PERMISSION_GRANTED -> "allowed"
                else -> "not allowed"
            }
            "${name.substringAfterLast('.').padEnd(28)} $answer"
        }

    /** Which apps share their music. Play a song over CarPlay first, to see whether BYD's CarPlay is one of them. */
    private fun players() = try {
        getSystemService(MediaSessionManager::class.java)
            .getActiveSessions(ComponentName(this, MusicAccess::class.java))
            .map { "Music from ${it.packageName}, song title: ${if (it.metadata?.getString(MediaMetadata.METADATA_KEY_TITLE) != null) "yes" else "no"}" }
            .ifEmpty { listOf("Music: no app is sharing anything") }
    } catch (_: SecurityException) {
        listOf("Music: access isn't allowed yet")
    }

    /** Every app that could be the car's navigation, to find the right one for split screen. */
    private fun maps() = packageManager
        .queryIntentActivities(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)
        .map { it.activityInfo.packageName to it.loadLabel(packageManager).toString() }
        .filter { (name, label) -> listOf("map", "nav", "waze").any { it in "$name $label".lowercase() } }
        .map { (name, label) -> "Navigation app: $label ($name)" }
        .ifEmpty { listOf("Navigation app: none found") } +
        (SplitScreen.mapApp(this)?.let {
            "Split screen would open: ${it.component?.packageName}, which ${if (SplitScreen.canShare(this, it)) "can" else "can't"} share the screen"
        } ?: "Split screen would open: nothing")

    /**
     * Whether this car has entries for the lane lines the front camera sees, and whether we may read them.
     * BYD's list of entries differs per car, so they are looked up by name. While parked the driving
     * assistance is probably asleep, so an answer without a value is still good news.
     */
    private fun laneLines(sdk: BydSdk): List<String> {
        val entries = listOf("", "\$Adas", "\$Setting", "\$Instrument").flatMap { part ->
            try {
                Class.forName("android.hardware.bydauto.BYDAutoFeatureIds$part").fields.toList()
            } catch (_: ClassNotFoundException) {
                emptyList()
            }
        }
            .filter { it.type == Int::class.javaPrimitiveType && ("LANE_LINE" in it.name || "CURVATURE" in it.name) }
            .distinctBy { it.name }
        if (entries.isEmpty()) return listOf("Lane lines: this car has no entries for them")
        return entries.map { field ->
            val name = field.name.padEnd(34)
            try {
                val entry = field.getInt(null)
                if (entry == 0) "$name not on this car"
                else "$name works    ${sdk.readEntry("adas.BYDAutoADASDevice", entry)}"
            } catch (e: Throwable) {
                "$name failed   ${e.javaClass.simpleName} ${e.message}"
            }
        }
    }

    private class Probe(val device: String, val method: String, vararg val args: Int) {
        fun ask(sdk: BydSdk): String {
            val name = "$method(${args.joinToString()})".padEnd(34)
            return try {
                "$name works    ${sdk.read(device, method, *args)}"
            } catch (e: SecurityException) {
                "$name refused  ${e.message}"
            } catch (e: ReflectiveOperationException) {
                "$name missing  ${e.javaClass.simpleName} ${e.message}"
            } catch (e: Throwable) {
                "$name failed   ${e.javaClass.simpleName} ${e.message}"
            }
        }
    }

    private companion object {
        const val MB = 1024 * 1024

        val PROBES = listOf(
            Probe("speed.BYDAutoSpeedDevice", "getCurrentSpeed"),
            Probe("speed.BYDAutoSpeedDevice", "getBrakeDeepness"),
            Probe("gearbox.BYDAutoGearboxDevice", "getGearboxAutoModeType"),
            Probe("gearbox.BYDAutoGearboxDevice", "getCurrentGear"),
            Probe("gearbox.BYDAutoGearboxDevice", "getBrakePedalState"),
            Probe("statistic.BYDAutoStatisticDevice", "getElecPercentageValue"),
            Probe("statistic.BYDAutoStatisticDevice", "getSOCBatteryPercentage"),
            Probe("statistic.BYDAutoStatisticDevice", "getFuelPercentageValue"),
            Probe("statistic.BYDAutoStatisticDevice", "getElecDrivingRangeValue"),
            Probe("statistic.BYDAutoStatisticDevice", "getFuelDrivingRangeValue"),
            Probe("light.BYDAutoLightDevice", "getTurnLightFlashState"),
            // The meaning of the numbers differs in BYD's own lists, so note the mode the car shows.
            Probe("energy.BYDAutoEnergyDevice", "getOperationMode"),
            // 1 is EV and 3 is HEV.
            Probe("energy.BYDAutoEnergyDevice", "getEnergyMode"),
            // 1 means no charging cable.
            Probe("charging.BYDAutoChargingDevice", "getChargingGunState"),
            // 1 is the parking lights, 2 low beam, 3 high beam, 4 and 5 the signals.
        ) + (1..5).map { Probe("light.BYDAutoLightDevice", "getLightStatus", it) } +
            // 1 is the driver, 2 beside the driver, 3 to 5 the back. A 1 means fastened.
            (1..5).map { Probe("safetybelt.BYDAutoSafetyBeltDevice", "getSafetyBeltStatus", it) } +
            (1..4).map { Probe("tyre.BYDAutoTyreDevice", "getTyrePressureValue", it) } +
            (1..9).map { Probe("radar.BYDAutoRadarDevice", "getRadarProbeState", it) } +
            (1..4).map { Probe("doorlock.BYDAutoDoorLockDevice", "getDoorLockStatus", it) } +
            (1..4).map { Probe("bodywork.BYDAutoBodyworkDevice", "getWindowState", it) } +
            // 1 is how far the steering wheel is turned, 2 how fast it turns.
            (1..2).map { Probe("bodywork.BYDAutoBodyworkDevice", "getSteeringWheelValue", it) } +
            // 1 to 4 are the doors, 5 the bonnet and 6 the boot.
            (1..6).map { Probe("bodywork.BYDAutoBodyworkDevice", "getDoorState", it) }
    }
}
