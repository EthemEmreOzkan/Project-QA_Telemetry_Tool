package com.qatelemetrytool.telemetry

import kotlin.math.max

data class FpsMetrics(
  val fps: Double,
  val droppedFrames: Int,
  val windowId: Long = 0L,
)

interface FpsSource {
  fun start()
  fun stop()
  fun getLatestMetrics(): FpsMetrics
}

/**
 * Tracks frame drops (stutters/hitches) relative to the game's actual frame cadence.
 * Ignores long idle pauses (> 500 ms) so static menus do not inflate drop counts.
 */
class FrameDropTracker {

  private var lastFrameNanos = 0L
  private var emaFrameNanos = DEFAULT_FRAME_NANOS.toDouble()

  fun onFrame(frameTimeNanos: Long): Boolean {
    if (lastFrameNanos == 0L) {
      lastFrameNanos = frameTimeNanos
      return false
    }

    val deltaNanos = frameTimeNanos - lastFrameNanos
    lastFrameNanos = frameTimeNanos

    if (deltaNanos <= 0L || deltaNanos > IDLE_PAUSE_THRESHOLD_NANOS) {
      return false
    }

    val dropThresholdNanos = max(
      MIN_DROP_THRESHOLD_NANOS,
      (emaFrameNanos * DROP_MULTIPLIER).toLong(),
    )
    val isDrop = deltaNanos > dropThresholdNanos

    if (!isDrop) {
      emaFrameNanos = (emaFrameNanos * 0.85) + (deltaNanos * 0.15)
    }

    return isDrop
  }

  fun reset() {
    lastFrameNanos = 0L
    emaFrameNanos = DEFAULT_FRAME_NANOS.toDouble()
  }

  companion object {
    private const val DEFAULT_FRAME_NANOS = 16_666_667L
    private const val MIN_DROP_THRESHOLD_NANOS = 33_333_333L
    private const val IDLE_PAUSE_THRESHOLD_NANOS = 500_000_000L
    private const val DROP_MULTIPLIER = 1.75
  }
}
