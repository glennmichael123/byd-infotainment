package io.github.glennmichael123.cockpit

import android.content.Context
import android.os.Handler
import android.os.HandlerThread
import android.os.SystemClock
import org.json.JSONObject

/**
 * Reads the car while the app is on screen, and hands over messages for the web screens. The shape is
 * CarState in web-ui/src/car/state.ts. A value the car doesn't give is left out, which means unknown.
 *
 * What BYD's numbers mean comes from other projects and is not yet confirmed on this car (issue 59).
 */
class CarReader(context: Context, private val onDrive: () -> Unit, private val send: (String) -> Unit) {
    private val sdk = BydSdk(context.applicationContext)
    private val values = HashMap<String, JSONObject>()
    private var thread: HandlerThread? = null
    private var handler: Handler? = null
    private var nextSlow = 0L

    @Volatile var night: Boolean? = null

    @Volatile var parked = false
        private set

    /** P was seen, and D not yet since. */
    private var leaving = false

    fun start() {
        if (thread != null) return
        val thread = HandlerThread("car").also { it.start() }
        val handler = Handler(thread.looper)
        this.thread = thread
        this.handler = handler
        handler.post(object : Runnable {
            override fun run() {
                step()
                handler.postDelayed(this, FAST_MS)
            }
        })
    }

    fun stop() {
        handler?.removeCallbacksAndMessages(null)
        thread?.quitSafely()
        thread = null
        handler = null
        nextSlow = 0
        parked = false
        leaving = false
    }

    private fun step() {
        keep("gear", ::gear)
        keep("speedKmh") { number(0.0..300.0, SPEED, "getCurrentSpeed") }
        keep("brake") { number(0.0..100.0, SPEED, "getBrakeDeepness")?.let { it > 0 } }
        keep("signal", ::signal)
        keep("headlights", ::headlights)
        keep("belt", ::belt)
        keep("parking", ::parking)
        keep("locked", ::locked)
        keep("night") { night }
        parked = values["gear"]?.let { it.get("value") == "P" && age(it) < 1000 } ?: false
        if (parked) leaving = true
        else if (leaving && values["gear"]?.get("value") == "D") {
            // Once after each P, so a turn with R and D in it doesn't do it again.
            leaving = false
            onDrive()
        }
        // Only shown while parked, so only asked for then.
        if (parked) {
            keep("windowsOpen", ::windowsOpen)
            keep("bootOpen", ::bootOpen)
        }

        if (SystemClock.elapsedRealtime() >= nextSlow) {
            nextSlow = SystemClock.elapsedRealtime() + SLOW_MS
            keep("batteryPercent") { number(0.0..100.0, STATISTIC, "getElecPercentageValue") }
            keep("fuelPercent") { number(0.0..100.0, STATISTIC, "getFuelPercentageValue") }
            // 1000 and 1023 mean "no answer".
            keep("electricRangeKm") { number(0.0..999.0, STATISTIC, "getElecDrivingRangeValue") }
            keep("fuelRangeKm") { number(0.0..2000.0, STATISTIC, "getFuelDrivingRangeValue") }
            keep("tyresPsi", ::tyres)
        }

        val state = JSONObject(values as Map<*, *>).put("speedFromGps", false)
        send(JSONObject().put("type", "car").put("now", SystemClock.elapsedRealtime()).put("state", state).toString())
    }

    /**
     * Stores a value with the time it was read. If the car answers with something that makes no sense, it
     * becomes unknown at once. If the car doesn't answer, the old value stays and the screens let it expire.
     */
    private fun keep(name: String, read: () -> Any?) {
        val value = try {
            read()
        } catch (_: Throwable) {
            return
        }
        if (value == null) values.remove(name)
        else values[name] = JSONObject().put("value", value).put("at", SystemClock.elapsedRealtime())
    }

    private fun age(value: JSONObject) = SystemClock.elapsedRealtime() - value.getLong("at")

    private fun number(valid: ClosedFloatingPointRange<Double>, device: String, method: String, vararg args: Int) =
        sdk.read(device, method, *args).takeIf { it in valid }

    private fun code(device: String, method: String, vararg args: Int) = sdk.read(device, method, *args).toInt()

    private fun gear(): String? {
        val auto = try {
            GEARS[code(GEARBOX, "getGearboxAutoModeType")]
        } catch (_: Throwable) {
            null
        }
        return auto ?: CURRENT_GEARS[code(GEARBOX, "getCurrentGear")]
    }

    private fun signal() = when (code(LIGHT, "getTurnLightFlashState")) {
        1 -> "off"
        2, 3 -> "left"
        4, 5 -> "right"
        6, 7, 8, 9 -> "hazard"
        else -> null
    }

    /** 1 is the parking lights, 2 low beam and 3 high beam. Each is 1 when on and 0 when off. Off only if all three say so. */
    private fun headlights(): String? {
        val (parking, low, high) = (1..3).map { code(LIGHT, "getLightStatus", it) }
        return when {
            high == 1 -> "high"
            high != 0 -> null
            low == 1 -> "low"
            low != 0 -> null
            parking == 1 -> "parking"
            parking == 0 -> "off"
            else -> null
        }
    }

    /** Area 1 is the driver. BYD's names say 1 is fastened and 0 is not. Anything else is unknown, never fastened. */
    private fun belt(): Boolean? = when (code(BELT, "getSafetyBeltStatus", 1)) {
        1 -> true
        0 -> false
        else -> null
    }

    private fun parking() = JSONObject().apply {
        CORNERS.forEach { (corner, area) ->
            val near = when (code(RADAR, "getRadarProbeState", area)) {
                1 -> "clear"
                // 2 is BYD's green: something is there, but further away.
                2, 3 -> "close"
                4 -> "veryClose"
                else -> "unknown"
            }
            put(corner, near)
        }
    }

    /** Each door: 1 is unlocked and 2 is locked. Anything else is unknown, never locked. */
    private fun locked() = JSONObject().apply {
        DOORS.forEach { (corner, area) ->
            val locked: Any = when (code(DOOR_LOCK, "getDoorLockStatus", area)) {
                1 -> false
                2 -> true
                else -> JSONObject.NULL
            }
            put(corner, locked)
        }
    }

    /**
     * Each window. BYD's names say 1 is fully open, 4 half open, 5 open a crack and 2 closed. Anything else,
     * such as 0 or stopped on the way, is unknown until the car test shows what this car really answers.
     */
    private fun windowsOpen() = JSONObject().apply {
        CORNERS.forEach { (corner, area) ->
            val open: Any = when (code(BODYWORK, "getWindowState", area)) {
                1, 4, 5 -> true
                2 -> false
                else -> JSONObject.NULL
            }
            put(corner, open)
        }
    }

    /** Door 6 is the boot. Another project saw 0 for closed and 1 for open. Anything else is unknown. */
    private fun bootOpen(): Boolean? = when (code(BODYWORK, "getDoorState", 6)) {
        1 -> true
        0 -> false
        else -> null
    }

    /** BYD is thought to give kPa. Anything that can't be a tyre in kPa is unknown, not converted. */
    private fun tyres() = JSONObject().apply {
        TYRES.forEach { (tyre, area) ->
            put(tyre, number(100.0..450.0, TYRE, "getTyrePressureValue", area)?.let { it / KPA_PER_PSI } ?: JSONObject.NULL)
        }
    }

    private companion object {
        const val FAST_MS = 150L
        const val SLOW_MS = 5000L
        const val KPA_PER_PSI = 6.895

        const val SPEED = "speed.BYDAutoSpeedDevice"
        const val GEARBOX = "gearbox.BYDAutoGearboxDevice"
        const val STATISTIC = "statistic.BYDAutoStatisticDevice"
        const val LIGHT = "light.BYDAutoLightDevice"
        const val BELT = "safetybelt.BYDAutoSafetyBeltDevice"
        const val RADAR = "radar.BYDAutoRadarDevice"
        const val BODYWORK = "bodywork.BYDAutoBodyworkDevice"
        const val DOOR_LOCK = "doorlock.BYDAutoDoorLockDevice"
        const val TYRE = "tyre.BYDAutoTyreDevice"

        val GEARS = mapOf(1 to "P", 2 to "R", 3 to "N", 4 to "D")
        val CURRENT_GEARS = mapOf(3 to "P", 1 to "R", 0 to "N", 2 to "D")
        val CORNERS = mapOf("frontLeft" to 1, "frontRight" to 2, "rearLeft" to 3, "rearRight" to 4)
        // Not the same order as the parking sensors.
        val DOORS = mapOf("frontLeft" to 1, "rearLeft" to 2, "frontRight" to 3, "rearRight" to 4)
        val TYRES = mapOf("fl" to 1, "fr" to 2, "rl" to 3, "rr" to 4)
    }
}
