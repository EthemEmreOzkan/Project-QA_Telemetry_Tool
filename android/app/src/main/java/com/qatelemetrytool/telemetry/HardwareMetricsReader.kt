package com.qatelemetrytool.telemetry

import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager
import android.os.Build
import android.os.PowerManager
import kotlin.math.max
import kotlin.math.round

data class RamMetrics(
  val usedRamMb: Int,
  val availableRamMb: Int,
  val totalRamMb: Int,
)

data class HardwareMetrics(
  val batteryTempC: Double,
  val thermalStatus: String,
  val thermalHeadroom: Double?,
  val usedRamMb: Int,
  val availableRamMb: Int,
  val totalRamMb: Int,
)

class HardwareMetricsReader(context: Context) {

  private val appContext: Context = context.applicationContext
  private val activityManager: ActivityManager? =
    appContext.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
  private val powerManager: PowerManager? =
    appContext.getSystemService(Context.POWER_SERVICE) as? PowerManager

  fun readBatteryTempC(): Double {
    val batteryIntent = appContext.registerReceiver(
      null,
      IntentFilter(Intent.ACTION_BATTERY_CHANGED),
    )
    val tenthsOfDegree = batteryIntent?.getIntExtra(
      BatteryManager.EXTRA_TEMPERATURE,
      INVALID_TEMPERATURE,
    ) ?: INVALID_TEMPERATURE

    if (tenthsOfDegree == INVALID_TEMPERATURE) {
      return 0.0
    }

    val celsius = tenthsOfDegree / 10.0
    return round(celsius * 10.0) / 10.0
  }

  fun readThermalStatus(): String {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
      return THERMAL_NONE
    }

    val status = powerManager?.currentThermalStatus ?: PowerManager.THERMAL_STATUS_NONE
    return when (status) {
      PowerManager.THERMAL_STATUS_NONE -> THERMAL_NONE
      PowerManager.THERMAL_STATUS_LIGHT -> THERMAL_LIGHT
      PowerManager.THERMAL_STATUS_MODERATE -> THERMAL_MODERATE
      PowerManager.THERMAL_STATUS_SEVERE -> THERMAL_SEVERE
      PowerManager.THERMAL_STATUS_CRITICAL,
      PowerManager.THERMAL_STATUS_EMERGENCY,
      PowerManager.THERMAL_STATUS_SHUTDOWN,
      -> THERMAL_CRITICAL
      else -> THERMAL_NONE
    }
  }

  fun readThermalHeadroom(): Double? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
      return null
    }

    return try {
      val headroom = powerManager?.getThermalHeadroom(THERMAL_FORECAST_SECONDS) ?: Float.NaN
      if (headroom.isNaN() || headroom < 0f) {
        null
      } else {
        round(headroom.toDouble() * 100.0) / 100.0
      }
    } catch (_: Exception) {
      null
    }
  }

  fun readRamMetrics(): RamMetrics {
    val manager = activityManager ?: return RamMetrics(0, 0, 0)
    val memoryInfo = ActivityManager.MemoryInfo()
    manager.getMemoryInfo(memoryInfo)

    val totalRamMb = (memoryInfo.totalMem / BYTES_PER_MB).toInt()
    val availableRamMb = (memoryInfo.availMem / BYTES_PER_MB).toInt()
    val usedRamMb = max(0, totalRamMb - availableRamMb)

    return RamMetrics(
      usedRamMb = usedRamMb,
      availableRamMb = availableRamMb,
      totalRamMb = totalRamMb,
    )
  }

  fun readAll(): HardwareMetrics {
    val ram = readRamMetrics()
    return HardwareMetrics(
      batteryTempC = readBatteryTempC(),
      thermalStatus = readThermalStatus(),
      thermalHeadroom = readThermalHeadroom(),
      usedRamMb = ram.usedRamMb,
      availableRamMb = ram.availableRamMb,
      totalRamMb = ram.totalRamMb,
    )
  }

  companion object {
    private const val BYTES_PER_MB = 1024L * 1024L
    private const val INVALID_TEMPERATURE = Int.MIN_VALUE
    private const val THERMAL_FORECAST_SECONDS = 10

    const val THERMAL_NONE = "NONE"
    const val THERMAL_LIGHT = "LIGHT"
    const val THERMAL_MODERATE = "MODERATE"
    const val THERMAL_SEVERE = "SEVERE"
    const val THERMAL_CRITICAL = "CRITICAL"
  }
}
