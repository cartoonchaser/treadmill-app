package io.github.cartoonchaser.trailpad

import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.drawable.Icon
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager

/** The walk that is going on, shared by the screen and the notification. */
@SuppressLint("StaticFieldLeak") // holds the application context only
object Walk {
    class Message(val char: String, val bytes: ByteArray)

    var treadmill: Treadmill? = null
    var active = false
    var paused = false
    var title = "Walk"
    var text = ""
    var stop: Message? = null
    var pause: Message? = null
    var toPage: ((String) -> Unit)? = null

    /** Sent straight to the treadmill, so it works even if the page has frozen. */
    fun send(message: Message?, then: () -> Unit = {}) {
        val belt = treadmill
        if (belt == null || message == null) return then()
        belt.write(message.char, message.bytes, true) { _, _ -> then() }
    }

    fun start(context: Context) {
        active = true
        runCatching { context.startForegroundService(Intent(context, WalkService::class.java)) }
    }

    fun end(context: Context) {
        active = false
        context.stopService(Intent(context, WalkService::class.java))
    }

    /** Nobody is left to control the belt, so it stops. */
    fun abandon(context: Context) {
        if (!active) return
        send(stop)
        end(context)
    }
}

/** Keeps a walk alive while the screen is off or another app is open, with a notification to control it. */
class WalkService : Service() {
    private val main = Handler(Looper.getMainLooper())
    private var awake: PowerManager.WakeLock? = null
    private var shown = ""
    private val beat = object : Runnable {
        override fun run() {
            Walk.toPage?.invoke("tick")
            val now = "${Walk.title}|${Walk.text}|${Walk.paused}"
            if (now != shown) {
                shown = now
                getSystemService(NotificationManager::class.java).notify(ID, build())
            }
            main.postDelayed(this, 1000)
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        getSystemService(NotificationManager::class.java)
            .createNotificationChannel(NotificationChannel(CHANNEL, "Walk in progress", NotificationManager.IMPORTANCE_LOW))
        val note = build()
        if (Build.VERSION.SDK_INT >= 29) startForeground(ID, note, ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE)
        else startForeground(ID, note)
        awake = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "trailpad:walk").apply { acquire(5 * 60 * 60 * 1000L) }
        main.post(beat)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            "stop" -> { Walk.send(Walk.stop); Walk.toPage?.invoke("stop") }
            "pause" -> { Walk.send(Walk.pause); Walk.toPage?.invoke("pause") }
        }
        return START_NOT_STICKY
    }

    /** The app was swiped away. */
    override fun onTaskRemoved(rootIntent: Intent?) {
        Walk.abandon(applicationContext)
    }

    override fun onDestroy() {
        main.removeCallbacks(beat)
        awake?.let { if (it.isHeld) it.release() }
        super.onDestroy()
    }

    private fun build(): Notification {
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val builder = Notification.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.walk_icon)
            .setContentTitle(Walk.title)
            .setContentText(Walk.text)
            .setContentIntent(open)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .setCategory(Notification.CATEGORY_WORKOUT)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setColor(getColor(R.color.icon_bg))
        // There is no Resume here on purpose: the belt only starts from the app, after its countdown.
        if (!Walk.paused) builder.addAction(button("pause", "Pause"))
        builder.addAction(button("stop", "Stop"))
        if (Build.VERSION.SDK_INT >= 31) builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE)
        return builder.build()
    }

    private fun button(action: String, label: String): Notification.Action {
        val intent = Intent(this, WalkService::class.java).setAction(action)
        val tap = PendingIntent.getService(this, if (action == "stop") 1 else 2, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        return Notification.Action.Builder(Icon.createWithResource(this, R.drawable.walk_icon), label, tap).build()
    }

    private companion object {
        const val ID = 7
        const val CHANNEL = "walk"
    }
}
