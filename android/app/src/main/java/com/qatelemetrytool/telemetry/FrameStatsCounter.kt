package com.qatelemetrytool.telemetry

import kotlin.math.max
import kotlin.math.min
import kotlin.math.round

/**
 * Thread-safe frame statistics shared by every FPS source.
 *
 * - FPS is computed from unique frames inside a sliding 1-second window and lightly
 *   smoothed so 1-frame boundary jitter does not cause visual flicker, while genuine
 *   slowdowns (e.g. 45 -> 20 FPS) appear within ~1 second.
 * - Drops count distinct perceptible frame hitches (interval > max(48 ms, 2.2x learned cadence)),
 *   avoiding both single-VSync quantization false positives on 90/120 Hz screens and
 *   runaway +25 drop spikes from a single brief pause.
 */
class FrameStatsCounter {

  private val lock = Any()

  private val arrivalTimes = LongArray(ARRIVAL_CAPACITY)
  private var arrivalHead = 0
  private var arrivalSize = 0

  private var firstArrivalNanos = 0L
  private var lastArrivalNanos = 0L
  private var lastSourceNanos = 0L
  private var totalFrames = 0L
  private var totalDrops = 0L
  private var learnedIntervals = 0
  private var referenceIntervalNanos = 0.0
  private var smoothedFps = 0.0
  private var hasSmoothedFps = false
  private var worstIntervalNanos = 0L

  fun reset() {
    synchronized(lock) {
      arrivalHead = 0
      arrivalSize = 0
      firstArrivalNanos = 0L
      lastArrivalNanos = 0L
      lastSourceNanos = 0L
      totalFrames = 0L
      totalDrops = 0L
      learnedIntervals = 0
      referenceIntervalNanos = 0.0
      smoothedFps = 0.0
      hasSmoothedFps = false
      worstIntervalNanos = 0L
    }
  }

  fun onFrame(arrivalNanos: Long, sourceNanos: Long) {
    synchronized(lock) {
      val frameNanos = if (sourceNanos > 0L) sourceNanos else arrivalNanos

      totalFrames += 1
      if (firstArrivalNanos == 0L) {
        firstArrivalNanos = arrivalNanos
      }
      lastArrivalNanos = arrivalNanos

      arrivalTimes[arrivalHead] = arrivalNanos
      arrivalHead = (arrivalHead + 1) % ARRIVAL_CAPACITY
      if (arrivalSize < ARRIVAL_CAPACITY) {
        arrivalSize += 1
      }

      val previousFrameNanos = lastSourceNanos
      lastSourceNanos = frameNanos
      if (previousFrameNanos == 0L) {
        return@synchronized
      }

      val intervalNanos = frameNanos - previousFrameNanos
      if (intervalNanos > 0L) {
        registerInterval(intervalNanos)
      }
    }
  }

  fun snapshot(nowNanos: Long): FpsMetrics {
    synchronized(lock) {
      if (firstArrivalNanos == 0L || nowNanos - lastArrivalNanos > IDLE_RESET_NANOS) {
        smoothedFps = 0.0
        hasSmoothedFps = false
        val worstMs = worstIntervalNanos / NANOS_PER_MILLI
        worstIntervalNanos = 0L
        return FpsMetrics(
          fps = 0.0,
          totalFrames = totalFrames,
          totalDrops = totalDrops,
          referenceIntervalMs = referenceIntervalNanos / NANOS_PER_MILLI,
          worstIntervalMs = worstMs,
        )
      }

      val windowStartNanos = nowNanos - FPS_WINDOW_NANOS
      var framesInWindow = 0
      var index = arrivalHead

      for (step in 0 until arrivalSize) {
        index = if (index == 0) ARRIVAL_CAPACITY - 1 else index - 1
        if (arrivalTimes[index] <= windowStartNanos) {
          break
        }
        framesInWindow += 1
      }

      val observedNanos =
        min(FPS_WINDOW_NANOS, max(MIN_FPS_WINDOW_NANOS, nowNanos - firstArrivalNanos))
      val rawFps = framesInWindow * NANOS_PER_SECOND / observedNanos.toDouble()

      smoothedFps = if (!hasSmoothedFps) {
        hasSmoothedFps = true
        rawFps
      } else {
        (rawFps * FPS_EMA_ALPHA) + (smoothedFps * (1.0 - FPS_EMA_ALPHA))
      }

      val worstIntervalMs = worstIntervalNanos / NANOS_PER_MILLI
      worstIntervalNanos = 0L

      return FpsMetrics(
        fps = round(smoothedFps * 10.0) / 10.0,
        totalFrames = totalFrames,
        totalDrops = totalDrops,
        referenceIntervalMs = referenceIntervalNanos / NANOS_PER_MILLI,
        worstIntervalMs = worstIntervalMs,
      )
    }
  }

  private fun registerInterval(intervalNanos: Long) {
    if (intervalNanos > PAUSE_THRESHOLD_NANOS) {
      learnedIntervals = 0
      referenceIntervalNanos = 0.0
      return
    }

    worstIntervalNanos = max(worstIntervalNanos, intervalNanos)

    if (learnedIntervals < WARMUP_INTERVALS) {
      referenceIntervalNanos +=
        (intervalNanos - referenceIntervalNanos) / (learnedIntervals + 1)
      learnedIntervals += 1
      return
    }

    val dropThresholdNanos = max(
      referenceIntervalNanos * DROP_RATIO,
      MIN_DROP_INTERVAL_NANOS.toDouble(),
    )
    if (intervalNanos > dropThresholdNanos) {
      totalDrops += 1L
    }

    val clippedNanos =
      min(intervalNanos.toDouble(), referenceIntervalNanos * OUTLIER_CLIP_RATIO)
    referenceIntervalNanos +=
      (clippedNanos - referenceIntervalNanos) * REFERENCE_SMOOTHING
  }

  companion object {
    private const val ARRIVAL_CAPACITY = 512
    private const val FPS_WINDOW_NANOS = 1_000_000_000L
    private const val MIN_FPS_WINDOW_NANOS = 250_000_000L
    private const val IDLE_RESET_NANOS = 1_250_000_000L
    private const val PAUSE_THRESHOLD_NANOS = 550_000_000L
    private const val WARMUP_INTERVALS = 8
    // 2.2x + 48 ms floor ignores normal 90 Hz 2-vs-3 VSync jitter (~35 ms) while catching real hitches.
    private const val DROP_RATIO = 2.2
    private const val MIN_DROP_INTERVAL_NANOS = 48_000_000L
    private const val OUTLIER_CLIP_RATIO = 2.0
    private const val REFERENCE_SMOOTHING = 0.12
    private const val FPS_EMA_ALPHA = 0.72
    private const val NANOS_PER_SECOND = 1_000_000_000.0
    private const val NANOS_PER_MILLI = 1_000_000.0
  }
}
