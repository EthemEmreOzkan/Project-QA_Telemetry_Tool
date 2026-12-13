package com.qatelemetrytool.telemetry

import android.os.Handler
import android.os.Looper
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule

class TelemetryModule(
  reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext) {

  private val hardwareMetricsReader = HardwareMetricsReader(reactContext.applicationContext)
  private val fpsMonitor = FpsMonitor()
  private val mainHandler = Handler(Looper.getMainLooper())

  @Volatile
  private var isStreaming = false

  private val emitRunnable = object : Runnable {
    override fun run() {
      if (!isStreaming) {
        return
      }

      emitTelemetrySnapshot()
      mainHandler.postDelayed(this, EMIT_INTERVAL_MS)
    }
  }

  override fun getName(): String = MODULE_NAME

  @ReactMethod
  fun startTelemetry() {
    mainHandler.post {
      if (isStreaming) {
        return@post
      }

      isStreaming = true
      fpsMonitor.start()
      mainHandler.removeCallbacks(emitRunnable)
      mainHandler.postDelayed(emitRunnable, EMIT_INTERVAL_MS)
    }
  }

  @ReactMethod
  fun stopTelemetry() {
    mainHandler.post {
      isStreaming = false
      mainHandler.removeCallbacks(emitRunnable)
      fpsMonitor.stop()
    }
  }

  @ReactMethod
  fun getSnapshot(promise: Promise) {
    try {
      promise.resolve(buildSnapshotMap())
    } catch (error: Exception) {
      promise.reject(ERROR_CODE_SNAPSHOT, error.message, error)
    }
  }

  @ReactMethod
  fun addListener(eventName: String) {
    // Required by React Native NativeEventEmitter.
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    // Required by React Native NativeEventEmitter.
  }

  override fun invalidate() {
    isStreaming = false
    mainHandler.removeCallbacks(emitRunnable)
    fpsMonitor.stop()
    super.invalidate()
  }

  private fun emitTelemetrySnapshot() {
    if (!reactApplicationContext.hasActiveReactInstance()) {
      return
    }

    val payload = buildSnapshotMap()
    reactApplicationContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit(EVENT_TELEMETRY_UPDATE, payload)
  }

  private fun buildSnapshotMap(): WritableMap {
    val hardware = hardwareMetricsReader.readAll()
    val fpsMetrics = fpsMonitor.getLatestMetrics()

    return Arguments.createMap().apply {
      putDouble("fps", fpsMetrics.fps)
      putInt("droppedFrames", fpsMetrics.totalDrops.toInt())
      putDouble("batteryTempC", hardware.batteryTempC)
      putString("thermalStatus", hardware.thermalStatus)
      if (hardware.thermalHeadroom != null) {
        putDouble("thermalHeadroom", hardware.thermalHeadroom)
      } else {
        putNull("thermalHeadroom")
      }
      putInt("usedRamMb", hardware.usedRamMb)
      putInt("availableRamMb", hardware.availableRamMb)
      putInt("totalRamMb", hardware.totalRamMb)
      putDouble("timestamp", System.currentTimeMillis().toDouble())
    }
  }

  companion object {
    const val MODULE_NAME = "TelemetryModule"
    const val EVENT_TELEMETRY_UPDATE = "onTelemetryUpdate"
    private const val ERROR_CODE_SNAPSHOT = "TELEMETRY_SNAPSHOT_ERROR"
    private const val EMIT_INTERVAL_MS = 1000L
  }
}
