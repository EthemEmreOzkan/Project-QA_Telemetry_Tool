package com.qatelemetrytool.overlay

import android.os.SystemClock
import com.qatelemetrytool.telemetry.FpsMetrics
import com.qatelemetrytool.telemetry.HardwareMetrics
import kotlin.math.max
import kotlin.math.round

data class RecordedOverlaySession(
  val gameName: String,
  val levelName: String,
  val result: String,
  val durationSec: Int,
  val avgFps: Double,
  val droppedFrames: Int,
  val avgTempC: Double,
  val maxTempC: Double,
  val avgRamMb: Int,
  val qaNotes: String,
)

class OverlaySessionRecorder {

  private var isRecording = false
  private var gameName = DEFAULT_GAME_NAME
  private var levelNumber = 1
  private var startElapsedMs = 0L

  // FPS is only trusted while a "game FPS" source is active. Each stretch measured by such a
  // source is a segment; frames and drops are exact deltas of the source's cumulative counters.
  private var isFpsSegmentOpen = false
  private var segmentStartElapsedMs = 0L
  private var segmentBaseFrames = 0L
  private var segmentBaseDrops = 0L
  private var measuredFrames = 0L
  private var measuredDrops = 0L
  private var measuredMillis = 0L

  private var sampleCount = 0
  private var tempSum = 0.0
  private var maxTempC = 0.0
  private var ramSum = 0L

  fun isActive(): Boolean = isRecording

  fun getCurrentLevelName(): String = "Level $levelNumber"

  fun getElapsedSeconds(): Int {
    if (!isRecording) {
      return 0
    }
    return max(0, ((SystemClock.elapsedRealtime() - startElapsedMs) / 1000L).toInt())
  }

  fun getDropsSoFar(current: FpsMetrics): Int {
    val openSegmentDrops = if (isFpsSegmentOpen) {
      max(0L, current.totalDrops - segmentBaseDrops)
    } else {
      0L
    }
    return (measuredDrops + openSegmentDrops).toInt()
  }

  fun startLevel(configuredGameName: String, fps: FpsMetrics, isGameFps: Boolean) {
    gameName = configuredGameName.trim().ifEmpty { DEFAULT_GAME_NAME }
    startElapsedMs = SystemClock.elapsedRealtime()

    isFpsSegmentOpen = false
    measuredFrames = 0L
    measuredDrops = 0L
    measuredMillis = 0L
    if (isGameFps) {
      openFpsSegment(fps)
    }

    sampleCount = 0
    tempSum = 0.0
    maxTempC = 0.0
    ramSum = 0L
    isRecording = true
  }

  fun recordHardwareSample(hardwareMetrics: HardwareMetrics) {
    if (!isRecording) {
      return
    }

    sampleCount += 1
    tempSum += hardwareMetrics.batteryTempC
    if (hardwareMetrics.batteryTempC > maxTempC) {
      maxTempC = hardwareMetrics.batteryTempC
    }
    ramSum += hardwareMetrics.usedRamMb
  }

  fun onFpsSourceChanged(previous: FpsMetrics, next: FpsMetrics, nextIsGameFps: Boolean) {
    if (!isRecording) {
      return
    }

    closeFpsSegment(previous)
    if (nextIsGameFps) {
      openFpsSegment(next)
    }
  }

  fun finishLevel(
    result: String,
    finalFps: FpsMetrics,
    fallbackHardware: HardwareMetrics,
  ): RecordedOverlaySession? {
    if (!isRecording) {
      return null
    }

    closeFpsSegment(finalFps)

    val durationSec = max(1, getElapsedSeconds())
    val recordedLevelName = getCurrentLevelName()
    val isFpsMeasured = measuredMillis >= MIN_MEASURED_MILLIS

    val avgFps = if (isFpsMeasured) {
      roundOneDecimal(measuredFrames * 1000.0 / measuredMillis)
    } else {
      0.0
    }

    val avgTempC = if (sampleCount > 0) {
      roundOneDecimal(tempSum / sampleCount)
    } else {
      roundOneDecimal(fallbackHardware.batteryTempC)
    }

    val peakTempC = if (sampleCount > 0) {
      roundOneDecimal(maxTempC)
    } else {
      roundOneDecimal(fallbackHardware.batteryTempC)
    }

    val avgRamMb = if (sampleCount > 0) {
      (ramSum / sampleCount).toInt()
    } else {
      fallbackHardware.usedRamMb
    }

    isRecording = false
    levelNumber += 1

    return RecordedOverlaySession(
      gameName = gameName,
      levelName = recordedLevelName,
      result = result,
      durationSec = durationSec,
      avgFps = avgFps,
      droppedFrames = if (isFpsMeasured) measuredDrops.toInt() else 0,
      avgTempC = avgTempC,
      maxTempC = peakTempC,
      avgRamMb = avgRamMb,
      qaNotes = if (isFpsMeasured) "" else FPS_NOT_MEASURED_NOTE,
    )
  }

  fun reset() {
    isRecording = false
    isFpsSegmentOpen = false
    measuredFrames = 0L
    measuredDrops = 0L
    measuredMillis = 0L
    sampleCount = 0
    tempSum = 0.0
    maxTempC = 0.0
    ramSum = 0L
  }

  private fun openFpsSegment(fps: FpsMetrics) {
    isFpsSegmentOpen = true
    segmentStartElapsedMs = SystemClock.elapsedRealtime()
    segmentBaseFrames = fps.totalFrames
    segmentBaseDrops = fps.totalDrops
  }

  private fun closeFpsSegment(fps: FpsMetrics) {
    if (!isFpsSegmentOpen) {
      return
    }

    measuredFrames += max(0L, fps.totalFrames - segmentBaseFrames)
    measuredDrops += max(0L, fps.totalDrops - segmentBaseDrops)
    measuredMillis += SystemClock.elapsedRealtime() - segmentStartElapsedMs
    isFpsSegmentOpen = false
  }

  private fun roundOneDecimal(value: Double): Double = round(value * 10.0) / 10.0

  companion object {
    const val RESULT_WIN = "WIN"
    const val RESULT_LOSE = "LOSE"
    private const val DEFAULT_GAME_NAME = "QA Game"
    private const val MIN_MEASURED_MILLIS = 500L
    private const val FPS_NOT_MEASURED_NOTE =
      "FPS ölçülmedi (ekran yakalama kapalıydı)."
  }
}
