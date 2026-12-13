package com.qatelemetrytool.telemetry

/**
 * Snapshot of frame statistics.
 * [totalFrames] and [totalDrops] are cumulative since the source was started,
 * so callers can compute exact deltas between any two reads without timing aliasing.
 */
data class FpsMetrics(
  val fps: Double,
  val totalFrames: Long,
  val totalDrops: Long,
  val referenceIntervalMs: Double,
  val worstIntervalMs: Double,
) {
  companion object {
    val EMPTY = FpsMetrics(
      fps = 0.0,
      totalFrames = 0L,
      totalDrops = 0L,
      referenceIntervalMs = 0.0,
      worstIntervalMs = 0.0,
    )
  }
}

interface FpsSource {
  /**
   * True when frames come from the game's own render output.
   * False when frames only reflect this app's UI (display refresh rate, not game FPS).
   */
  val isGameFps: Boolean

  fun start()
  fun stop()
  fun getLatestMetrics(): FpsMetrics
}
