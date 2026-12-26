package com.qatelemetrytool.overlay

import android.os.SystemClock
import com.qatelemetrytool.telemetry.SurfaceReading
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

  private var baseline = SurfaceReading()
  private var elapsedMs = 0L
  private var frameCount = 0L
  private var dropCount = 0L
  private var frameDurationNs = 0L
  private var paused = false

  fun isPaused(): Boolean = paused

  private fun runningMillis() =
    if (paused) 0L else SystemClock.elapsedRealtime() - startElapsedMs

  fun pause(fps: SurfaceReading) {
    if (!isRecording || paused) return
    elapsedMs += runningMillis()
    frameCount += fps.frames - baseline.frames
    dropCount += fps.drops - baseline.drops
    frameDurationNs += fps.durationNs - baseline.durationNs
    paused = true
  }

  fun resume(fps: SurfaceReading) {
    if (!isRecording || !paused) return
    baseline = fps
    startElapsedMs = SystemClock.elapsedRealtime()
    paused = false
  }

  fun cancel() {
    isRecording = false
    paused = false
  }

  private var sampleCount = 0
  private var tempSum = 0.0
  private var maxTempC = 0.0
  private var ramSum = 0L

  fun isActive(): Boolean = isRecording

  fun currentLevel(): Int = levelNumber

  fun selectLevel(number: Int) {
    if (!isRecording && number > 0) {
      levelNumber = number
    }
  }

  fun getCurrentLevelName(): String = "Level $levelNumber"

  fun getElapsedSeconds(): Int {
    if (!isRecording) {
      return 0
    }
    return max(0, ((elapsedMs + runningMillis()) / 1000L).toInt())
  }

  fun getDropsSoFar(current: SurfaceReading): Int =
    (dropCount + (if (paused) 0L else current.drops - baseline.drops)).toInt()

  fun startLevel(configuredGameName: String, fps: SurfaceReading) {
    if (isRecording) return
    gameName = configuredGameName.trim().ifEmpty { DEFAULT_GAME_NAME }
    startElapsedMs = SystemClock.elapsedRealtime()
    baseline = fps
    paused = false
    elapsedMs = 0
    frameCount = 0
    dropCount = 0
    frameDurationNs = 0
    sampleCount = 0
    tempSum = 0.0
    maxTempC = 0.0
    ramSum = 0L
    isRecording = true
  }

  fun recordHardwareSample(hardwareMetrics: HardwareMetrics) {
    if (!isRecording || paused) {
      return
    }

    sampleCount += 1
    tempSum += hardwareMetrics.batteryTempC
    if (hardwareMetrics.batteryTempC > maxTempC) {
      maxTempC = hardwareMetrics.batteryTempC
    }
    ramSum += hardwareMetrics.usedRamMb
  }

  fun finishLevel(
    result: String,
    finalFps: SurfaceReading,
    fallbackHardware: HardwareMetrics,
    note: String,
  ): RecordedOverlaySession? {
    if (!isRecording) {
      return null
    }

    pause(finalFps)
    val measuredFrames = frameCount
    val measuredMillis = frameDurationNs / 1_000_000.0
    val measuredDrops = dropCount.toInt()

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

    cancel()
    if (result == RESULT_WIN && levelNumber < Int.MAX_VALUE) {
      levelNumber += 1
    }

    return RecordedOverlaySession(
      gameName = gameName,
      levelName = recordedLevelName,
      result = result,
      durationSec = durationSec,
      avgFps = avgFps,
      droppedFrames = if (isFpsMeasured) measuredDrops else 0,
      avgTempC = avgTempC,
      maxTempC = peakTempC,
      avgRamMb = avgRamMb,
      qaNotes = listOf(note.trim(), when {
        !isFpsMeasured -> "FPS ölçülmedi: ${finalFps.reason.ifBlank { "Yetersiz süre" }}"
        measuredMillis < durationSec * 800 -> "FPS kısmi ölçüm: ${(measuredMillis / 1000).toInt()} sn"
        else -> ""
      }).filter { it.isNotEmpty() }.joinToString(" · "),
    )
  }

  private fun roundOneDecimal(value: Double): Double = round(value * 10.0) / 10.0

  companion object {
    const val RESULT_WIN = "WIN"
    const val RESULT_LOSE = "LOSE"
    private const val DEFAULT_GAME_NAME = "QA Game"
    private const val MIN_MEASURED_MILLIS = 500L
  }
}
