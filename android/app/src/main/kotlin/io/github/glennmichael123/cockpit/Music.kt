package io.github.glennmichael123.cockpit

import android.app.NotificationManager
import android.content.ComponentName
import android.content.Context
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.os.Handler
import android.os.Looper
import android.service.notification.NotificationListenerService
import org.json.JSONObject

/** Android starts this by itself once the owner allows it. It reads no notifications and leaves at once. */
class MusicAccess : NotificationListenerService() {
    override fun onListenerConnected() = requestUnbind()
}

/** The song that is playing in whichever app plays it. */
class Music(private val context: Context, private val send: (String) -> Unit) {
    private val access = ComponentName(context, MusicAccess::class.java)
    private val sessions = context.getSystemService(MediaSessionManager::class.java)
    private val handler = Handler(Looper.getMainLooper())
    private var player: MediaController? = null
    private var listening = false

    private val changed = MediaSessionManager.OnActiveSessionsChangedListener { follow(it?.firstOrNull()) }
    private val updates = object : MediaController.Callback() {
        override fun onMetadataChanged(metadata: MediaMetadata?) = tell()
        override fun onPlaybackStateChanged(state: PlaybackState?) = tell()
    }

    fun start() {
        val allowed = context.getSystemService(NotificationManager::class.java).isNotificationListenerAccessGranted(access)
        try {
            if (allowed && !listening) {
                sessions.addOnActiveSessionsChangedListener(changed, access, handler)
                listening = true
            }
            if (allowed) return follow(sessions.getActiveSessions(access).firstOrNull())
        } catch (_: SecurityException) {
            // Allowed in the settings, but refused by the car's system. The same as not allowed.
        }
        send("""{"type":"music","music":{"access":false}}""")
    }

    fun stop() {
        if (listening) sessions.removeOnActiveSessionsChangedListener(changed)
        listening = false
        player?.unregisterCallback(updates)
        player = null
    }

    fun previous() = player?.transportControls?.skipToPrevious()

    fun next() = player?.transportControls?.skipToNext()

    fun playPause() = player?.run { if (isPlaying(this)) transportControls.pause() else transportControls.play() }

    private fun isPlaying(player: MediaController) = player.playbackState?.state == PlaybackState.STATE_PLAYING

    private fun follow(next: MediaController?) {
        player?.unregisterCallback(updates)
        player = next?.also { it.registerCallback(updates, handler) }
        tell()
    }

    private fun tell() {
        val track = player?.let { player ->
            player.metadata?.getString(MediaMetadata.METADATA_KEY_TITLE)?.let { title ->
                JSONObject()
                    .put("title", title)
                    .put("artist", player.metadata?.getString(MediaMetadata.METADATA_KEY_ARTIST).orEmpty())
                    .put("playing", isPlaying(player))
            }
        }
        val music = JSONObject().put("access", true).put("track", track ?: JSONObject.NULL)
        send(JSONObject().put("type", "music").put("music", music).toString())
    }
}
