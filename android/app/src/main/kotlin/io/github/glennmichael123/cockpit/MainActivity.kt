package io.github.glennmichael123.cockpit

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.content.MutableContextWrapper
import android.content.pm.ApplicationInfo
import android.content.res.Configuration
import android.os.Bundle
import android.os.SystemClock
import android.provider.Settings
import android.text.format.DateFormat
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.IOException

/** The web screens. They can move to a new MainActivity without loading again, see [MainActivity.handOver]. */
private class Page(app: Context) {
    val context = MutableContextWrapper(app)
    val web = WebView(context)
    var ready = false
    var owner: MainActivity? = null
}

/** Shows the web screens, which are inside the app, and gives them the car and the music. */
class MainActivity : Activity() {
    private lateinit var page: Page
    private lateinit var car: CarReader
    private lateinit var music: Music
    private var visible = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        car = CarReader(this, { runOnUiThread { if (visible) SplitScreen.open(this) } }) { json -> runOnUiThread { toPage(json) } }
        music = Music(this, ::toPage)
        car.night = isNight(resources.configuration)

        WebView.setWebContentsDebuggingEnabled(applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0)
        page = waiting?.also { waiting = null } ?: Page(applicationContext).apply { load() }
        page.owner = this
        page.context.baseContext = this
        (page.web.parent as? ViewGroup)?.removeView(page.web)
        setContentView(page.web)

        if (savedInstanceState == null) {
            val missing = BydSdk.missingPermissions(this)
            if (missing.isNotEmpty()) requestPermissions(missing, 0)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun Page.load() {
        web.apply {
            setBackgroundColor(getColor(R.color.ground))
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
            settings.javaScriptEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.blockNetworkLoads = true
            // For the chime when the gear changes.
            settings.mediaPlaybackRequiresUserGesture = false
            // The car's text size setting would push things out of place.
            settings.textZoom = 100
            addJavascriptInterface(FromPage(this@load), "CockpitApp")
            webViewClient = Pages(this@load)
            loadUrl("$HOME/index.html")
        }
    }

    /** Leaves the screens for the next MainActivity, just before this one closes. */
    fun handOver() {
        page.owner = null
        waiting = page
    }

    override fun onStart() {
        super.onStart()
        visible = true
        page.web.onResume()
        feed()
    }

    override fun onStop() {
        visible = false
        car.stop()
        music.stop()
        if (page.owner === this) page.web.onPause()
        super.onStop()
    }

    override fun onDestroy() {
        if (page.owner === this) page.web.destroy()
        super.onDestroy()
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        car.night = isNight(newConfig)
    }

    private fun isNight(config: Configuration) = when (config.uiMode and Configuration.UI_MODE_NIGHT_MASK) {
        Configuration.UI_MODE_NIGHT_YES -> true
        Configuration.UI_MODE_NIGHT_NO -> false
        else -> null
    }

    /** Starts the data, once the page is loaded and on screen. */
    private fun feed() {
        if (!page.ready || !visible) return
        toPage(JSONObject().put("type", "clock").put("hour12", !DateFormat.is24HourFormat(this)).toString())
        music.start()
        car.start()
    }

    private fun toPage(json: String) {
        if (page.ready && page.owner === this && visible) page.web.evaluateJavascript("receiveFromCar(${JSONObject.quote(json)})", null)
    }

    private class FromPage(private val page: Page) {
        @JavascriptInterface
        fun post(command: String) {
            page.web.post {
                if (command == "ready") page.ready = true
                page.owner?.answer(command)
            }
        }
    }

    /** Everything the page may ask for. None of it reaches the car. */
    private fun answer(command: String) {
        when (command) {
            "ready" -> feed()
            "previous" -> music.previous()
            "playPause" -> music.playPause()
            "next" -> music.next()
            "openMusicAccess" -> if (car.parked) openMusicAccess()
        }
    }

    private fun openMusicAccess() {
        try {
            startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
        } catch (_: RuntimeException) {
            // BYD may have removed this page from the settings. The music card then stays as it is.
        }
    }

    /** Answers every request from the files inside the app. Nothing goes to the internet. */
    private class Pages(private val page: Page) : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) =
            !request.url.toString().startsWith("$HOME/")

        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
            val path = request.url.path.orEmpty().removePrefix("/")
            val type = TYPES[path.substringAfterLast('.')]
            if (request.url.toString().startsWith("$HOME/") && type != null) {
                try {
                    return WebResourceResponse(type, null, view.context.assets.open("web/$path"))
                } catch (_: IOException) {
                    // Falls through to "not found".
                }
            }
            return WebResourceResponse("text/plain", null, 404, "Not found", null, ByteArrayInputStream(ByteArray(0)))
        }

        /** The web part crashed. Start again, unless it keeps crashing. */
        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            page.ready = false
            if (waiting === page) waiting = null
            page.owner?.startAgain()
            return true
        }
    }

    private fun startAgain() {
        val now = SystemClock.elapsedRealtime()
        if (now - lastCrash < 10_000) finish() else recreate()
        lastCrash = now
    }

    private companion object {
        /** A name that can never exist on the internet. */
        const val HOME = "https://cockpit.invalid"

        val TYPES = mapOf(
            "html" to "text/html",
            "js" to "text/javascript",
            "css" to "text/css",
            "woff2" to "font/woff2",
            "glb" to "model/gltf-binary",
        )

        var lastCrash = -10_000L

        /** Screens between two activities. */
        @SuppressLint("StaticFieldLeak")
        var waiting: Page? = null
    }
}
