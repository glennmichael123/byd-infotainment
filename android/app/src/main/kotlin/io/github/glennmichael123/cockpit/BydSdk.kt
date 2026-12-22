package io.github.glennmichael123.cockpit

import android.content.Context
import android.content.pm.PackageManager
import android.content.pm.PermissionInfo
import android.os.SystemClock
import java.lang.reflect.InvocationTargetException

/**
 * BYD's own SDK. It is part of the car's system and isn't published, so it is found by name
 * while running. Anywhere else, every read fails and the value stays unknown.
 *
 * Only reads: a method that doesn't start with "get" is refused.
 */
class BydSdk(private val context: Context) {
    private class Failure(val error: Throwable, val at: Long)

    private val devices = HashMap<String, Any>()
    private val failures = HashMap<String, Failure>()

    /** Asks for one number, such as read("speed.BYDAutoSpeedDevice", "getCurrentSpeed"). Throws if the car won't say. */
    fun read(device: String, method: String, vararg args: Int): Double {
        require(method.startsWith("get")) { "Only reading is allowed" }
        try {
            val target = device(device)
            val types = Array<Class<*>>(args.size) { Int::class.java }
            val answer = target.javaClass.getMethod(method, *types).invoke(target, *args.toTypedArray())
            return (answer as Number).toDouble()
        } catch (e: InvocationTargetException) {
            throw e.targetException
        }
    }

    /** Asks for one of BYD's numbered entries, for values that have no method of their own. Only reads. */
    fun readEntry(device: String, entry: Int): Double {
        val target = device(device)
        val get = target.javaClass.getMethod("get", IntArray::class.java, Class::class.java)
        var refused: Throwable = IllegalArgumentException("No kind of number fits")
        for ((type, field) in KINDS) {
            try {
                val answer = get.invoke(target, intArrayOf(entry), type) ?: continue
                return (answer.javaClass.getField(field).get(answer) as Number).toDouble()
            } catch (e: InvocationTargetException) {
                // BYD answers like this when the entry is another kind of number.
                if (e.targetException !is IllegalArgumentException) throw e.targetException
                refused = e.targetException
            }
        }
        throw refused
    }

    private fun device(name: String): Any {
        devices[name]?.let { return it }
        // Don't keep hammering a door that just closed.
        failures[name]?.let { if (SystemClock.elapsedRealtime() - it.at < RETRY_MS) throw it.error }
        try {
            val device = Class.forName("android.hardware.bydauto.$name")
                .getMethod("getInstance", Context::class.java)
                .invoke(null, context) ?: error("BYD gave nothing back")
            devices[name] = device
            return device
        } catch (e: Throwable) {
            val error = if (e is InvocationTargetException) e.targetException else e
            failures[name] = Failure(error, SystemClock.elapsedRealtime())
            throw error
        }
    }

    companion object {
        private const val RETRY_MS = 10_000L
        private val KINDS = listOf(
            Double::class.javaPrimitiveType to "doubleValue",
            Float::class.javaPrimitiveType to "floatValue",
            Int::class.javaPrimitiveType to "intValue",
        )

        /** BYD permissions this app lists, that exist here and that the owner still has to allow. */
        fun missingPermissions(context: Context): Array<String> {
            val packages = context.packageManager
            val listed = packages.getPackageInfo(context.packageName, PackageManager.GET_PERMISSIONS).requestedPermissions
            return listed.orEmpty().filter { name ->
                name.contains("BYDAUTO") &&
                    context.checkSelfPermission(name) != PackageManager.PERMISSION_GRANTED &&
                    try {
                        packages.getPermissionInfo(name, 0).protection == PermissionInfo.PROTECTION_DANGEROUS
                    } catch (_: PackageManager.NameNotFoundException) {
                        false
                    }
            }.toTypedArray()
        }
    }
}
