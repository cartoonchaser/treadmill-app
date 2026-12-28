package io.github.cartoonchaser.trailpad

import android.content.Context
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ElevationGainedRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.metadata.Device
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.request.AggregateGroupByPeriodRequest
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.health.connect.client.units.Length
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.Period
import java.time.ZoneId

/** Saves walks to Health Connect and reads the daily step count. */
class Health(private val context: Context) {
    private val writeWalk = HealthPermission.getWritePermission(ExerciseSessionRecord::class)
    private val writeDistance = HealthPermission.getWritePermission(DistanceRecord::class)
    private val writeClimb = HealthPermission.getWritePermission(ElevationGainedRecord::class)
    private val readSteps = HealthPermission.getReadPermission(StepsRecord::class)
    val permissions = setOf(writeWalk, writeDistance, writeClimb, readSteps)

    fun sdk() = HealthConnectClient.getSdkStatus(context)
    private fun client() = HealthConnectClient.getOrCreate(context)

    suspend fun status(): JSONObject {
        val ready = sdk() == HealthConnectClient.SDK_AVAILABLE
        val granted = if (ready) client().permissionController.getGrantedPermissions() else emptySet()
        return JSONObject()
            .put("state", if (ready) "ready" else if (sdk() == HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) "install" else "none")
            .put("save", writeWalk in granted).put("steps", readSteps in granted)
    }

    /** Each walk has its own id, so sending one twice updates it instead of adding a copy. */
    suspend fun save(walks: JSONArray): JSONObject {
        val granted = client().permissionController.getGrantedPermissions()
        if (writeWalk !in granted) throw IllegalStateException("Health Connect access is off")
        val device = Device(type = Device.TYPE_PHONE)
        val records = mutableListOf<Record>()
        for (i in 0 until walks.length()) {
            val w = walks.getJSONObject(i)
            val id = w.getLong("t")
            val end = Instant.ofEpochMilli(minOf(id, System.currentTimeMillis()))
            val start = end.minusSeconds(maxOf(1L, w.getLong("s")))
            val zone = ZoneId.systemDefault().rules
            val from = zone.getOffset(start)
            val to = zone.getOffset(end)
            fun meta(kind: String) = Metadata.activelyRecorded(device, "trailpad-$kind-$id")
            records += ExerciseSessionRecord(
                startTime = start, startZoneOffset = from, endTime = end, endZoneOffset = to, metadata = meta("walk"),
                exerciseType = ExerciseSessionRecord.EXERCISE_TYPE_WALKING, title = w.optString("n", "Treadmill walk"), notes = "Treadmill walk in Trailpad"
            )
            val metres = w.optDouble("km", 0.0) * 1000
            if (metres > 0 && writeDistance in granted) records += DistanceRecord(start, from, end, to, Length.meters(metres), meta("distance"))
            val climbed = w.optDouble("up", 0.0)
            if (climbed > 0 && writeClimb in granted) records += ElevationGainedRecord(start, from, end, to, Length.meters(climbed), meta("climb"))
        }
        if (records.isNotEmpty()) client().insertRecords(records)
        return JSONObject().put("saved", walks.length())
    }

    /** Steps for the last seven days, counted once even if a watch and a phone both recorded them. */
    suspend fun steps(): JSONObject {
        val first = LocalDate.now().minusDays(6)
        val days = client().aggregateGroupByPeriod(
            AggregateGroupByPeriodRequest(
                metrics = setOf(StepsRecord.COUNT_TOTAL),
                timeRangeFilter = TimeRangeFilter.between(first.atStartOfDay(), LocalDate.now().plusDays(1).atStartOfDay()),
                timeRangeSlicer = Period.ofDays(1)
            )
        )
        val out = JSONObject()
        for (day in days) out.put(day.startTime.toLocalDate().toString(), day.result[StepsRecord.COUNT_TOTAL] ?: 0L)
        return JSONObject().put("days", out)
    }
}
