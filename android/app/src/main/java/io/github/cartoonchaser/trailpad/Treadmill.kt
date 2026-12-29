package io.github.cartoonchaser.trailpad

import android.annotation.SuppressLint
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCallback
import android.bluetooth.BluetoothGattCharacteristic
import android.bluetooth.BluetoothGattDescriptor
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanResult
import android.bluetooth.le.ScanSettings
import android.content.Context
import android.os.Build
import android.os.Handler
import android.os.Looper
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

/**
 * A plain Bluetooth pipe, used once for the treadmill and once for a heart rate strap: search, connect, listen, write. What the bytes mean is decided by the page (app.js),
 * so support for a treadmill can be fixed without installing a new app. Everything runs on the main thread.
 */
@SuppressLint("MissingPermission")
class Treadmill(private val context: Context, private val tag: String, private val send: (JSONObject) -> Unit) {
    private fun emit(event: JSONObject) = send(event.put("dev", tag))

    private class Op(val run: (BluetoothGatt) -> Boolean, val done: (ByteArray?, String?) -> Unit)

    private val main = Handler(Looper.getMainLooper())
    private val ops = ArrayDeque<Op>()
    private val chars = mutableMapOf<String, BluetoothGattCharacteristic>()
    private val seen = mutableMapOf<String, String>()
    private var current: Op? = null
    private var gatt: BluetoothGatt? = null
    private var pending: ((JSONObject?, String?) -> Unit)? = null
    private var wanted = emptyList<String>()
    private var discovering = false
    private var scanning: ScanCallback? = null
    private val slow = Runnable { finishOp(null, "The treadmill did not answer") }
    private val setupTimeout = Runnable { fail("It took too long to connect") }
    private val scanEnd = Runnable { stopScan(); emit(JSONObject().put("ev", "scanEnd")) }

    private fun adapter() = context.getSystemService(BluetoothManager::class.java)?.adapter
    fun available() = adapter() != null
    fun enabled() = adapter()?.isEnabled == true

    fun scan(seconds: Int, done: (JSONObject?, String?) -> Unit) {
        stopScan()
        close()
        seen.clear()
        val scanner = adapter()?.bluetoothLeScanner ?: return done(null, "Bluetooth is off")
        val listener = object : ScanCallback() {
            override fun onScanResult(type: Int, result: ScanResult) {
                val name = result.scanRecord?.deviceName ?: result.device.name ?: ""
                val services = result.scanRecord?.serviceUuids?.map { short(it.uuid) } ?: emptyList()
                val id = result.device.address
                main.post {
                    if (scanning == null || seen[id] == name) return@post
                    seen[id] = name
                    emit(JSONObject().put("ev", "found").put("id", id).put("name", name).put("rssi", result.rssi).put("services", JSONArray(services)))
                }
            }
            override fun onScanFailed(code: Int) {
                main.post { stopScan(); emit(JSONObject().put("ev", "scanEnd").put("error", "Bluetooth search failed ($code)")) }
            }
        }
        scanning = listener
        val settings = ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build()
        val started = runCatching { scanner.startScan(null, settings, listener) }
        if (started.isFailure) {
            scanning = null
            return done(null, "Couldn't search: ${started.exceptionOrNull()?.message}")
        }
        main.postDelayed(scanEnd, seconds * 1000L)
        done(JSONObject(), null)
    }

    fun stopScan() {
        main.removeCallbacks(scanEnd)
        val listener = scanning ?: return
        scanning = null
        runCatching { adapter()?.bluetoothLeScanner?.stopScan(listener) }
    }

    fun open(id: String, listenTo: List<String>, done: (JSONObject?, String?) -> Unit) {
        stopScan()
        close()
        val device = runCatching { adapter()?.getRemoteDevice(id) }.getOrNull() ?: return done(null, "Search for the treadmill again")
        pending = done
        wanted = listenTo
        discovering = false
        main.postDelayed(setupTimeout, 20000)
        gatt = device.connectGatt(context, false, callback, BluetoothDevice.TRANSPORT_LE)
        if (gatt == null) fail("Couldn't open Bluetooth")
    }

    fun write(char: String, bytes: ByteArray, first: Boolean, done: (JSONObject?, String?) -> Unit) {
        val target = chars[char] ?: return done(null, "Not connected")
        val op = Op({ g -> send(g, target, bytes) }) { _, error -> done(if (error == null) JSONObject() else null, error) }
        // Stop jumps ahead of anything still waiting.
        if (first) ops.addFirst(op) else ops.addLast(op)
        next()
    }

    fun read(char: String, done: (JSONObject?, String?) -> Unit) {
        val target = chars[char] ?: return done(null, "Not available")
        @Suppress("DEPRECATION")
        ops.addLast(Op({ it.readCharacteristic(target) }) { value, error -> done(if (error == null) JSONObject().put("bytes", json(value)) else null, error) })
        next()
    }

    fun close() {
        main.removeCallbacks(setupTimeout)
        main.removeCallbacks(slow)
        val waiting = listOfNotNull(current) + ops
        current = null
        ops.clear()
        chars.clear()
        gatt?.let { g -> runCatching { g.disconnect() }; runCatching { g.close() } }
        gatt = null
        waiting.forEach { it.done(null, "Disconnected") }
        val opening = pending
        pending = null
        opening?.invoke(null, "Cancelled")
    }

    private fun fail(message: String) {
        val done = pending
        pending = null
        close()
        done?.invoke(null, message)
    }

    private fun next() {
        if (current != null) return
        val g = gatt ?: return
        val op = ops.removeFirstOrNull() ?: return
        current = op
        main.postDelayed(slow, 3000)
        if (!runCatching { op.run(g) }.getOrDefault(false)) finishOp(null, "Bluetooth was busy")
    }

    private fun finishOp(value: ByteArray?, error: String?) {
        val op = current ?: return
        main.removeCallbacks(slow)
        current = null
        op.done(value, error)
        next()
    }

    @Suppress("DEPRECATION")
    private fun send(g: BluetoothGatt, c: BluetoothGattCharacteristic, bytes: ByteArray): Boolean {
        val type = if (c.properties and BluetoothGattCharacteristic.PROPERTY_WRITE != 0) BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT
        else BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE
        if (Build.VERSION.SDK_INT >= 33) return g.writeCharacteristic(c, bytes, type) == 0
        c.writeType = type
        c.value = bytes
        return g.writeCharacteristic(c)
    }

    @Suppress("DEPRECATION")
    private fun subscribe(g: BluetoothGatt, c: BluetoothGattCharacteristic): Boolean {
        g.setCharacteristicNotification(c, true)
        val d = c.getDescriptor(CONFIG) ?: return false
        val value = if (c.properties and BluetoothGattCharacteristic.PROPERTY_NOTIFY != 0) BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE
        else BluetoothGattDescriptor.ENABLE_INDICATION_VALUE
        if (Build.VERSION.SDK_INT >= 33) return g.writeDescriptor(d, value) == 0
        d.value = value
        return g.writeDescriptor(d)
    }

    private fun discover(g: BluetoothGatt) {
        if (g !== gatt || discovering) return
        discovering = true
        if (!g.discoverServices()) fail("Couldn't read the treadmill's features")
    }

    private fun ready(g: BluetoothGatt) {
        val found = JSONArray()
        for (service in g.services) for (c in service.characteristics) {
            chars.putIfAbsent(short(c.uuid), c)
            found.put(short(service.uuid) + "/" + short(c.uuid))
        }
        val failed = JSONArray()
        for (name in wanted) {
            val c = chars[name] ?: continue
            ops.addLast(Op({ subscribe(it, c) }) { _, error -> if (error != null) failed.put("$name: $error") })
        }
        // Runs after every subscription above, whether or not each one worked.
        ops.addLast(Op({ main.post { finishOp(null, null) }; true }) { _, error ->
            val done = pending
            if (done != null && error == null) {
                pending = null
                main.removeCallbacks(setupTimeout)
                done(JSONObject().put("name", g.device.name ?: seen[g.device.address] ?: "").put("chars", found).put("failed", failed), null)
            }
        })
        next()
    }

    private fun json(bytes: ByteArray?): JSONArray {
        val list = JSONArray()
        bytes?.forEach { list.put(it.toInt() and 0xff) }
        return list
    }

    private val callback = object : BluetoothGattCallback() {
        override fun onConnectionStateChange(g: BluetoothGatt, status: Int, state: Int) {
            main.post {
                if (g !== gatt) return@post
                if (state == BluetoothProfile.STATE_CONNECTED) {
                    // Status messages are longer than the default packet, so ask for bigger ones first.
                    if (!g.requestMtu(185)) discover(g) else main.postDelayed({ discover(g) }, 1500)
                } else if (state == BluetoothProfile.STATE_DISCONNECTED) {
                    if (pending != null) fail("The connection was refused ($status). Close other apps that use it, switch it off and on, and try again")
                    else { close(); emit(JSONObject().put("ev", "gone")) }
                }
            }
        }
        override fun onMtuChanged(g: BluetoothGatt, mtu: Int, status: Int) { main.post { discover(g) } }
        override fun onServicesDiscovered(g: BluetoothGatt, status: Int) { main.post { if (g === gatt) ready(g) } }
        override fun onCharacteristicWrite(g: BluetoothGatt, c: BluetoothGattCharacteristic, status: Int) = settle(g, null, status)
        override fun onDescriptorWrite(g: BluetoothGatt, d: BluetoothGattDescriptor, status: Int) = settle(g, null, status)
        override fun onCharacteristicRead(g: BluetoothGatt, c: BluetoothGattCharacteristic, value: ByteArray, status: Int) = settle(g, value, status)
        override fun onCharacteristicChanged(g: BluetoothGatt, c: BluetoothGattCharacteristic, value: ByteArray) = heard(c, value)

        @Deprecated("Used before Android 13") @Suppress("DEPRECATION")
        override fun onCharacteristicRead(g: BluetoothGatt, c: BluetoothGattCharacteristic, status: Int) {
            if (Build.VERSION.SDK_INT < 33) settle(g, c.value?.clone(), status)
        }
        @Deprecated("Used before Android 13") @Suppress("DEPRECATION")
        override fun onCharacteristicChanged(g: BluetoothGatt, c: BluetoothGattCharacteristic) {
            if (Build.VERSION.SDK_INT < 33) c.value?.let { heard(c, it.clone()) }
        }
        private fun settle(g: BluetoothGatt, value: ByteArray?, status: Int) {
            main.post { if (g === gatt) finishOp(value, if (status == BluetoothGatt.GATT_SUCCESS) null else "Bluetooth error $status") }
        }
        private fun heard(c: BluetoothGattCharacteristic, value: ByteArray) {
            main.post { emit(JSONObject().put("ev", "heard").put("char", short(c.uuid)).put("bytes", json(value))) }
        }
    }

    companion object {
        val CONFIG: UUID = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb")
        /** Standard ids become four characters, such as 1826. Others stay whole. */
        fun short(id: UUID): String {
            val s = id.toString()
            return if (s.startsWith("0000") && s.endsWith("-0000-1000-8000-00805f9b34fb")) s.substring(4, 8) else s
        }
    }
}
