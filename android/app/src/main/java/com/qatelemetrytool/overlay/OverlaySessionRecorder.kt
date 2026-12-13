package com.qatelemetrytool.overlay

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
  private var startTimeMs = 0L

  private var sampleCount = 0
  private var fpsSum = 0.0
  private var totalDroppedFrames = 0
  private var lastCountedWindowId = -1L
  private var tempSum = 0.0
  private var maxTempC = 0.0
  private var ramSum = 0L

  fun isActive(): Boolean = isRecording

  fun getCurrentLevelName(): String = "Level $levelNumber"

  fun getTotalDroppedFrames(): Int = totalDroppedFrames

  fun getElapsedSeconds(): Int {
    if (!isRecording) {
      return 0
    }
    return max(0, ((System.currentTimeMillis() - startTimeMs) / 1000L).toInt())
  }

  fun startLevel(configuredGameName: String) {
    gameName = configuredGameName.trim().ifEmpty { DEFAULT_GAME_NAME }
    startTimeMs = System.currentTimeMillis()
    sampleCount = 0
    fpsSum = 0.0
    totalDroppedFrames = 0
    lastCountedWindowId = -1L
    tempSum = 0.0
    maxTempC = 0.0
    ramSum = 0L
    isRecording = true
  }

  fun recordSample(fpsMetrics: FpsMetrics, hardwareMetrics: HardwareMetrics) {
    if (!isRecording) {
      return
    }

    sampleCount += 1
    fpsSum += fpsMetrics.fps

    if (fpsMetrics.windowId > 0L && fpsMetrics.windowId != lastCountedWindowId) {
      totalDroppedFrames += fpsMetrics.droppedFrames
      lastCountedWindowId = fpsMetrics.windowId
    }

    tempSum += hardwareMetrics.batteryTempC
    if (hardwareMetrics.batteryTempC > maxTempC) {
      maxTempC = hardwareMetrics.batteryTempC
    }
    ramSum += hardwareMetrics.usedRamMb
  }

  fun finishLevel(
    result: String,
    fallbackFps: FpsMetrics,
    fallbackHardware: HardwareMetrics,
  ): RecordedOverlaySession? {
    if (!isRecording) {
      return null
    }

    val durationSec = max(1, getElapsedSeconds())
    val recordedLevelName = getCurrentLevelName()

    val avgFps = if (sampleCount > 0) {
      roundOneDecimal(fpsSum / sampleCount)
    } else {
      roundOneDecimal(fallbackFps.fps)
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

    val finalDrops = if (sampleCount > 0) {
      totalDroppedFrames
    } else {
      fallbackFps.droppedFrames
    }

    isRecording = false
    levelNumber += 1

    return RecordedOverlaySession(
      gameName = gameName,
      levelName = recordedLevelName,
      result = result,
      durationSec = durationSec,
      avgFps = avgFps,
      droppedFrames = finalDrops,
      avgTempC = avgTempC,
      maxTempC = peakTempC,
      avgRamMb = avgRamMb,
      qaNotes = "",
    )
  }

  fun reset() {
    isRecording = false
    sampleCount = 0
    fpsSum = 0.0
    totalDroppedFrames = 0
    lastCountedWindowId = -1L
    tempSum = 0.0
    maxTempC = 0.0
    ramSum = 0L
  }

  private fun roundOneDecimal(value: Double): Double = round(value * 10.0) / 10.0

  companion object {
    const val RESULT_WIN = "WIN"
    const val RESULT_LOSE = "LOSE"
    private const val DEFAULT_GAME_NAME = "QA Game"
  }
}
