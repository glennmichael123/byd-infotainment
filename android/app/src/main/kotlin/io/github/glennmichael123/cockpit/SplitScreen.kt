package io.github.glennmichael123.cockpit

import android.annotation.SuppressLint
import android.app.Activity
import android.app.ActivityOptions
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper

/**
 * Opens the car's navigation beside this app: this app on the left, navigation on the right. It only opens
 * another app, and never touches the car.
 *
 * From Android 12L on, one official call does it. Android 10 can only put a newly opened app in the left half,
 * so [SplitHelperActivity] goes there first, puts navigation on the right, and opens this app again on the left.
 * The screens move along without loading again. Which half an app opens in is asked with a function Android 10 has but doesn't document. It needs no permission. On the versions in between
 * nothing happens, because forcing that way on a newer Android left one half black.
 */
object SplitScreen {
    /** BYD's own navigation, under the names seen in different cars. Not yet confirmed on this one. */
    private val MAPS = listOf("com.byd.launchermap", "com.byd.automap", "com.byd.naviauto")
    private const val LEFT_HALF = 3

    /** Android's numbers for "no", and for "only as a small floating window". */
    private val FULL_SCREEN_ONLY = setOf(0, 3)

    /** The activity that asked, while it is moving to the left half. */
    private var moving: Activity? = null

    /** Returns what happened, for the car test. */
    fun open(from: Activity): String {
        if (from.isInMultiWindowMode) return "already in split screen"
        val map = mapApp(from) ?: return "found no navigation app"
        if (!canShare(from, map)) return "${map.component?.packageName} only works full screen"
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S_V2) {
                from.startActivity(map.addFlags(BESIDE))
            } else if (Build.VERSION.SDK_INT > Build.VERSION_CODES.Q) {
                return "not possible on this Android"
            } else {
                val helper = Intent(from, SplitHelperActivity::class.java)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    .putExtra(SplitHelperActivity.MAP, map)
                from.startActivity(helper, leftHalf())
                moving = from
            }
            "asked for ${map.component?.packageName}"
        } catch (e: ReflectiveOperationException) {
            "this car blocks it (${e.javaClass.simpleName})"
        } catch (e: RuntimeException) {
            "failed (${e.javaClass.simpleName} ${e.message})"
        }
    }

    /** Android 10 can't move an open app to the left half, so this one closes and opens again there. */
    fun moveLeft(helper: Activity) {
        val from = moving ?: return
        moving = null
        (from as? MainActivity)?.handOver()
        from.finishAndRemoveTask()
        helper.startActivity(Intent(helper, from.javaClass).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), leftHalf())
    }

    /** It didn't work out, so everything stays where it is. */
    fun giveUp() {
        moving = null
    }

    fun mapApp(from: Activity): Intent? {
        val apps = from.packageManager
        MAPS.firstNotNullOfOrNull(apps::getLaunchIntentForPackage)?.let { return it }
        val any = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_APP_MAPS)
        return any.resolveActivity(apps)?.let { any.setComponent(it) }
    }

    /**
     * Whether the app may be shown in half the screen. An app that may not would push ours aside. Android has
     * the answer but doesn't document it. If it won't say, the app probably can, because most do.
     */
    @SuppressLint("BlockedPrivateApi", "DiscouragedPrivateApi", "SoonBlockedPrivateApi")
    fun canShare(from: Activity, map: Intent) = try {
        val info = from.packageManager.getActivityInfo(map.component!!, 0)
        ActivityInfo::class.java.getField("resizeMode").getInt(info) !in FULL_SCREEN_ONLY
    } catch (_: ReflectiveOperationException) {
        true
    } catch (_: PackageManager.NameNotFoundException) {
        false
    }

    @SuppressLint("BlockedPrivateApi", "DiscouragedPrivateApi", "SoonBlockedPrivateApi")
    private fun leftHalf(): Bundle {
        val options = ActivityOptions.makeBasic()
        ActivityOptions::class.java.getMethod("setLaunchWindowingMode", Int::class.javaPrimitiveType)
            .invoke(options, LEFT_HALF)
        return options.toBundle()
    }

    const val BESIDE = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_LAUNCH_ADJACENT
}

/**
 * Holds the left half for a moment. With it there, navigation opens on the right, and then our own app opens
 * over this one. If the car doesn't split the screen, this closes before navigation
 * opens, so nothing ever covers our app.
 */
class SplitHelperActivity : Activity() {
    private val handler = Handler(Looper.getMainLooper())
    private var step = 0

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        handler.postDelayed(::finish, LONGEST_MS)
    }

    override fun onWindowFocusChanged(focused: Boolean) {
        if (focused && step == 0) {
            step = 1
            val map = intent.getParcelableExtra<Intent>(MAP)
            if (isInMultiWindowMode && map != null) startActivity(map.addFlags(SplitScreen.BESIDE)) else finish()
        } else if (!focused && step == 1) {
            step = 2
            SplitScreen.moveLeft(this)
            handler.postDelayed(::finish, SWAP_MS)
        }
    }

    override fun onDestroy() {
        handler.removeCallbacksAndMessages(null)
        SplitScreen.giveUp()
        super.onDestroy()
    }

    companion object {
        const val MAP = "map"
        private const val SWAP_MS = 1000L
        private const val LONGEST_MS = 5000L
    }
}
