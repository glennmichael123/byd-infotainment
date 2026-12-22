package io.github.glennmichael123.cockpit

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.res.Configuration
import android.os.Bundle
import android.os.SystemClock
import android.provider.Settings
import android.text.format.DateFormat
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.io.IOException

/** Shows the web screens, which are inside the app, and gives them the car and the music. */
class MainActivity : Activity() {
    private lateinit var web: WebView
    private lateinit var car: CarReader
    private lateinit var music: Music
    private var ready = false
    private var visible = false

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        car = CarReader(this, { runOnUiThread { if (visible) SplitScreen.open(this) } }) { json -> runOnUiThread { toPage(json) } }
        music = Music(this, ::toPage)
        car.night = isNight(resources.configuration)

        WebView.setWebContentsDebuggingEnabled(applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0)
        web = WebView(this).apply {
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
            addJavascriptInterface(FromPage(), "CockpitApp")
            webViewClient = Pages()
            loadUrl("$HOME/index.html")
        }
        setContentView(web)

        if (savedInstanceState == null) {
            val missing = BydSdk.missingPermissions(this)
            if (missing.isNotEmpty()) requestPermissions(missing, 0)
        }
    }

    override fun onStart() {
        super.onStart()
        visible = true
        web.onResume()
        feed()
    }

    override fun onStop() {
        visible = false
        car.stop()
        music.stop()
        web.onPause()
        super.onStop()
    }

    override fun onDestroy() {
        web.destroy()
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
        if (!ready || !visible) return
        toPage(JSONObject().put("type", "clock").put("hour12", !DateFormat.is24HourFormat(this)).toString())
        music.start()
        car.start()
    }

    private fun toPage(json: String) {
        if (ready && visible) web.evaluateJavascript("receiveFromCar(${JSONObject.quote(json)})", null)
    }

    /** Everything the page may ask for. None of it reaches the car. */
    private inner class FromPage {
        @JavascriptInterface
        fun post(command: String) = runOnUiThread {
            when (command) {
                "ready" -> {
                    ready = true
                    feed()
                }
                "previous" -> music.previous()
                "playPause" -> music.playPause()
                "next" -> music.next()
                "openMusicAccess" -> if (car.parked) openMusicAccess()
            }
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
    private inner class Pages : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest) =
            !request.url.toString().startsWith("$HOME/")

        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
            val path = request.url.path.orEmpty().removePrefix("/")
            val type = TYPES[path.substringAfterLast('.')]
            if (request.url.toString().startsWith("$HOME/") && type != null) {
                try {
                    return WebResourceResponse(type, null, assets.open("web/$path"))
                } catch (_: IOException) {
                    // Falls through to "not found".
                }
            }
            return WebResourceResponse("text/plain", null, 404, "Not found", null, ByteArrayInputStream(ByteArray(0)))
        }

        /** The web part crashed. Start again, unless it keeps crashing. */
        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            ready = false
            val now = SystemClock.elapsedRealtime()
            if (now - lastCrash < 10_000) finish() else recreate()
            lastCrash = now
            return true
        }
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
    }
}
