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
import android.os.ParcelUuid
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

/** Talks to the treadmill with the standard Bluetooth fitness service. Everything runs on the main thread. */
@SuppressLint("MissingPermission")
class Treadmill(private val context: Context, private val emit: (JSONObject) -> Unit) {
    private class Op(val run: (BluetoothGatt) -> Boolean, val done: (ByteArray?, String?) -> Unit)

    private val main = Handler(Looper.getMainLooper())
    private val ops = ArrayDeque<Op>()
    private var current: Op? = null
    private var gatt: BluetoothGatt? = null
    private var control: BluetoothGattCharacteristic? = null
    private var pending: ((JSONObject?, String?) -> Unit)? = null
    private var stopScan: (() -> Unit)? = null
    private val slow = Runnable { finishOp(null, "The treadmill did not answer") }
    private val setupTimeout = Runnable { fail("The treadmill took too long to connect") }

    fun connect(done: (JSONObject?, String?) -> Unit) {
        close()
        pending = done
        val adapter = context.getSystemService(BluetoothManager::class.java)?.adapter
        if (adapter == null) return fail("This device has no Bluetooth")
        val scanner = adapter.bluetoothLeScanner
        if (!adapter.isEnabled || scanner == null) return fail("Turn on Bluetooth and try again")
        val callback = object : ScanCallback() {
            override fun onScanResult(type: Int, result: ScanResult) {
                val name = result.scanRecord?.deviceName ?: result.device.name ?: ""
                val fitness = result.scanRecord?.serviceUuids?.contains(ParcelUuid(SERVICE)) == true
                if (name.uppercase().startsWith("URTM") || fitness) main.post {
                    if (stopScan != null) {
                        stopScan?.invoke()
                        open(result.device)
                    }
                }
            }
            override fun onScanFailed(code: Int) { main.post { fail("Bluetooth search failed ($code)") } }
        }
        val giveUp = Runnable { fail("No treadmill found. Switch it on and close the UREVO app") }
        stopScan = {
            stopScan = null
            main.removeCallbacks(giveUp)
            runCatching { scanner.stopScan(callback) }
        }
        scanner.startScan(null, ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build(), callback)
        main.postDelayed(giveUp, 12000)
    }

    private fun open(device: BluetoothDevice) {
        main.postDelayed(setupTimeout, 20000)
        gatt = device.connectGatt(context, false, callback, BluetoothDevice.TRANSPORT_LE)
    }

    fun write(bytes: ByteArray, done: (JSONObject?, String?) -> Unit) {
        val target = control ?: return done(null, "Not connected")
        // Stop jumps ahead of anything still waiting.
        val op = Op({ g -> send(g, target, bytes) }) { _, error -> done(if (error == null) JSONObject() else null, error) }
        if (bytes.isNotEmpty() && bytes[0].toInt() == 8) ops.addFirst(op) else ops.addLast(op)
        next()
    }

    fun close() {
        stopScan?.invoke()
        main.removeCallbacks(setupTimeout)
        main.removeCallbacks(slow)
        val waiting = listOfNotNull(current) + ops
        current = null
        ops.clear()
        control = null
        gatt?.let { g -> runCatching { g.disconnect() }; runCatching { g.close() } }
        gatt = null
        waiting.forEach { it.done(null, "Disconnected") }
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
        if (!op.run(g)) finishOp(null, "Bluetooth was busy")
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
    private fun subscribe(g: BluetoothGatt, c: BluetoothGattCharacteristic, value: ByteArray): Boolean {
        g.setCharacteristicNotification(c, true)
        val d = c.getDescriptor(CONFIG) ?: return false
        if (Build.VERSION.SDK_INT >= 33) return g.writeDescriptor(d, value) == 0
        d.value = value
        return g.writeDescriptor(d)
    }

    private fun setUp(g: BluetoothGatt) {
        val service = g.getService(SERVICE)
        val data = service?.getCharacteristic(DATA)
        val point = service?.getCharacteristic(CONTROL)
        if (data == null || point == null) return fail("This treadmill does not offer standard fitness control")
        var range: ByteArray? = null
        service.getCharacteristic(RANGE)?.let { r ->
            @Suppress("DEPRECATION")
            ops.addLast(Op({ it.readCharacteristic(r) }) { value, _ -> range = value })
        }
        ops.addLast(Op({ subscribe(it, data, BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE) }) { _, error -> if (error != null) fail(error) })
        ops.addLast(Op({ subscribe(it, point, BluetoothGattDescriptor.ENABLE_INDICATION_VALUE) }) { _, _ ->
            val done = pending
            if (done != null) {
                pending = null
                main.removeCallbacks(setupTimeout)
                control = point
                done(JSONObject().put("name", g.device.name ?: "treadmill").put("range", json(range)), null)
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
                if (state == BluetoothProfile.STATE_CONNECTED) g.discoverServices()
                else if (state == BluetoothProfile.STATE_DISCONNECTED) {
                    if (pending != null) fail("Couldn't connect ($status). Close the UREVO app and try again")
                    else { close(); emit(JSONObject().put("ev", "gone")) }
                }
            }
        }
        override fun onServicesDiscovered(g: BluetoothGatt, status: Int) { main.post { if (g === gatt) setUp(g) } }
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
            val kind = when (c.uuid) { DATA -> "data"; CONTROL -> "reply"; else -> return }
            main.post { emit(JSONObject().put("ev", kind).put("bytes", json(value))) }
        }
    }

    companion object {
        private fun short(id: String) = UUID.fromString("0000$id-0000-1000-8000-00805f9b34fb")
        val SERVICE: UUID = short("1826")
        val DATA: UUID = short("2acd")
        val CONTROL: UUID = short("2ad9")
        val RANGE: UUID = short("2ad4")
        val CONFIG: UUID = short("2902")
    }
}
