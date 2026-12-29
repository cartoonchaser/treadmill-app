package io.github.cartoonchaser.trailpad

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.content.pm.PackageManager
import android.location.LocationManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.speech.tts.TextToSpeech
import android.view.View
import android.view.WindowManager
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.lifecycle.lifecycleScope
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.util.Locale

/** Shows Trailpad full screen and gives it Bluetooth, Health Connect and speech. */
class MainActivity : ComponentActivity() {
    private lateinit var web: WebView
    private lateinit var treadmill: Treadmill
    private lateinit var pulse: Treadmill
    private lateinit var health: Health
    private var page: JavaScriptReplyProxy? = null
    private var speech: TextToSpeech? = null
    private var afterBluetooth: ((Boolean) -> Unit)? = null
    private var afterHealth: (() -> Unit)? = null

    private val askBluetooth = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { result ->
        val next = afterBluetooth
        afterBluetooth = null
        next?.invoke(result.isNotEmpty() && result.values.all { it })
    }
    private val turnOnBluetooth = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) {
        val next = afterBluetooth
        afterBluetooth = null
        next?.invoke(treadmill.enabled())
    }
    private var afterNotify: (() -> Unit)? = null
    private val askNotify = registerForActivityResult(ActivityResultContracts.RequestPermission()) {
        afterNotify?.invoke()
        afterNotify = null
    }
    private val askHealth = registerForActivityResult(PermissionController.createRequestPermissionResultContract()) {
        afterHealth?.invoke()
        afterHealth = null
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val tell: (JSONObject) -> Unit = { event -> page?.postMessage(event.toString()) }
        treadmill = Treadmill(applicationContext, "belt", tell)
        pulse = Treadmill(applicationContext, "hr", tell)
        Walk.treadmill = treadmill
        Walk.toPage = { event -> tell(JSONObject().put("ev", event)) }
        health = Health(this)
        speech = TextToSpeech(this) { status -> if (status == TextToSpeech.SUCCESS) speech?.language = Locale.UK }
        openPage()
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                web.evaluateJavascript("window.nativeBack ? nativeBack() : false") { handled -> if (handled != "true") moveTaskToBack(true) }
            }
        })
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun openPage() {
        web = WebView(this)
        web.setBackgroundColor(getColor(R.color.page))
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.mediaPlaybackRequiresUserGesture = false
        web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false)
        web.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (!request.isForMainFrame || request.url.toString().startsWith(HOME)) return false
                runCatching { startActivity(Intent(Intent.ACTION_VIEW, request.url)) }
                return true
            }
            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (request.isForMainFrame) view.loadDataWithBaseURL(null, OFFLINE, "text/html", "utf-8", null)
            }
            override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
                page = null
                Walk.abandon(applicationContext)
                view.destroy()
                openPage()
                return true
            }
        }
        // Only Trailpad's own address can reach the treadmill and health data, not the videos inside it.
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            WebViewCompat.addWebMessageListener(web, "TrailpadNative", setOf(ORIGIN)) { _, message, _, isMainFrame, reply ->
                if (isMainFrame) {
                    page = reply
                    val request = message.data?.let { JSONObject(it) }
                    if (request != null) runCatching { handle(request, reply) }.onFailure {
                        reply.postMessage(JSONObject().put("id", request.optInt("id")).put("error", it.message ?: "Something went wrong").toString())
                    }
                }
            }
        }
        setContentView(web)
        web.loadUrl(HOME)
    }

    private fun handle(m: JSONObject, reply: JavaScriptReplyProxy) {
        val id = m.optInt("id")
        val done: (JSONObject?, String?) -> Unit = { value, error ->
            reply.postMessage(JSONObject().put("id", id).put("value", value ?: JSONObject.NULL).put("error", error ?: JSONObject.NULL).toString())
        }
        val device = if (m.optString("dev") == "hr") pulse else treadmill
        when (m.optString("cmd")) {
            "hello" -> done(JSONObject().put("version", 3).put("tv", packageManager.hasSystemFeature(PackageManager.FEATURE_LEANBACK)), null)
            "scan" -> withBluetooth(m.optBoolean("quiet")) { problem -> if (problem == null) device.scan(m.optInt("seconds", 20), done) else done(null, problem) }
            "scanStop" -> { device.stopScan(); done(null, null) }
            "open" -> device.open(m.optString("device"), strings(m.optJSONArray("listen")), done)
            "close" -> { device.close(); done(null, null) }
            "read" -> device.read(m.optString("char"), done)
            "write" -> {
                val list = m.optJSONArray("bytes") ?: JSONArray()
                device.write(m.optString("char", "2ad9"), ByteArray(list.length()) { list.getInt(it).toByte() }, m.optBoolean("first"), done)
            }
            "appSettings" -> {
                runCatching { startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null))) }
                done(null, null)
            }
            "walking" -> {
                val on = m.optBoolean("on")
                walking(on)
                if (on && m.optBoolean("belt")) {
                    Walk.stop = message(m.optJSONObject("stop"))
                    Walk.pause = message(m.optJSONObject("pause"))
                    Walk.title = m.optString("title", "Walk")
                    Walk.text = m.optString("text")
                    Walk.paused = false
                    Walk.start(applicationContext)
                } else Walk.end(applicationContext)
                done(null, null)
            }
            "notify" -> {
                Walk.title = m.optString("title")
                Walk.text = m.optString("text")
                Walk.paused = m.optBoolean("paused")
                done(null, null)
            }
            "notifyAsk" -> {
                val name = "android.permission.POST_NOTIFICATIONS"
                if (Build.VERSION.SDK_INT < 33 || checkSelfPermission(name) == PackageManager.PERMISSION_GRANTED) done(null, null)
                else { afterNotify = { done(null, null) }; askNotify.launch(name) }
            }
            "say" -> { speech?.speak(m.optString("text"), TextToSpeech.QUEUE_FLUSH, null, "trailpad"); done(null, null) }
            "copy" -> {
                getSystemService(ClipboardManager::class.java).setPrimaryClip(ClipData.newPlainText("Trailpad", m.optString("text")))
                done(null, null)
            }
            "healthStatus" -> work(done) { health.status() }
            "healthConnect" -> askForHealth(done)
            "healthOpen" -> {
                val opened = runCatching { startActivity(Intent(HealthConnectClient.ACTION_HEALTH_CONNECT_SETTINGS)) }
                done(null, if (opened.isFailure) "Couldn't open Health Connect" else null)
            }
            "healthSave" -> work(done) { health.save(m.optJSONArray("walks") ?: JSONArray()) }
            "healthSteps" -> work(done) { health.steps() }
            else -> done(null, "Update the Trailpad app to use this")
        }
    }

    private fun work(done: (JSONObject?, String?) -> Unit, block: suspend () -> JSONObject) {
        lifecycleScope.launch {
            try { done(block(), null) } catch (e: Exception) { done(null, e.message ?: "Health Connect didn't answer") }
        }
    }

    private fun askForHealth(done: (JSONObject?, String?) -> Unit) {
        when (health.sdk()) {
            HealthConnectClient.SDK_AVAILABLE -> {
                afterHealth = { work(done) { health.status() } }
                runCatching { askHealth.launch(health.permissions) }.onFailure { afterHealth = null; done(null, "Couldn't open Health Connect") }
            }
            HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> {
                runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.google.android.apps.healthdata"))) }
                done(null, "Install or update Health Connect, then try again")
            }
            else -> done(null, "This device doesn't support Health Connect")
        }
    }

    private fun message(o: JSONObject?): Walk.Message? {
        val list = o?.optJSONArray("bytes") ?: return null
        return Walk.Message(o.optString("char"), ByteArray(list.length()) { list.getInt(it).toByte() })
    }

    private fun strings(list: JSONArray?) = List(list?.length() ?: 0) { list!!.getString(it) }

    /** Sorts out permission, the Bluetooth switch and, on older phones, location. Passes on what is wrong, or null.
     * Quiet never shows a question: it is for connecting by itself. */
    private fun withBluetooth(quiet: Boolean, next: (String?) -> Unit) {
        if (!treadmill.available()) return next("This device has no Bluetooth")
        val needed = if (Build.VERSION.SDK_INT >= 31) arrayOf(Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_CONNECT)
        else arrayOf(Manifest.permission.ACCESS_FINE_LOCATION)
        if (needed.any { checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED }) {
            if (quiet) return next("NO_PERMISSION")
            afterBluetooth = { ok -> if (ok) withBluetooth(false, next) else next("NO_PERMISSION") }
            askBluetooth.launch(needed)
            return
        }
        if (!treadmill.enabled()) {
            if (quiet) return next("Bluetooth is off")
            afterBluetooth = { ok -> if (ok) withBluetooth(false, next) else next("Bluetooth is off. Turn it on and try again") }
            runCatching { turnOnBluetooth.launch(Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE)) }
                .onFailure { afterBluetooth = null; next("Bluetooth is off. Turn it on and try again") }
            return
        }
        if (Build.VERSION.SDK_INT in 28..30 && getSystemService(LocationManager::class.java)?.isLocationEnabled == false) {
            return next("Turn on Location. This Android version needs it to search for Bluetooth devices")
        }
        next(null)
    }

    @Suppress("DEPRECATION")
    private fun walking(on: Boolean) {
        if (on) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        val full = View.SYSTEM_UI_FLAG_FULLSCREEN or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
        val decor = window.decorView
        decor.systemUiVisibility = if (on) decor.systemUiVisibility or full else decor.systemUiVisibility and full.inv()
    }

    override fun onDestroy() {
        // Closing the app must never leave the belt running with nobody in control.
        if (Walk.active) {
            Walk.send(Walk.stop) { treadmill.close() }
            Walk.end(applicationContext)
        } else treadmill.close()
        pulse.close()
        Walk.toPage = null
        speech?.shutdown()
        web.destroy()
        super.onDestroy()
    }

    companion object {
        const val ORIGIN = "https://cartoonchaser.github.io"
        const val HOME = "$ORIGIN/treadmill-app/"
        const val OFFLINE = "<meta name=viewport content='width=device-width'><body style='font:18px sans-serif;padding:40px 24px;background:#f2f2f7;color:#1c1c1e'><h2>No connection</h2><p>Trailpad needs the internet to open. Check your connection and try again.</p><p><a href='$HOME' style='color:#0b7a57;font-weight:bold'>Try again</a></p>"
    }
}
