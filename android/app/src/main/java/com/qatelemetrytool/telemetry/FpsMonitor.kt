package com.qatelemetrytool.telemetry

import android.os.Handler
import android.os.Looper
import android.view.Choreographer
import kotlin.math.round

class FpsMonitor : FpsSource {

  private val mainHandler = Handler(Looper.getMainLooper())
  private val dropTracker = FrameDropTracker()

  @Volatile
  private var isRunning = false

  @Volatile
  private var latestMetrics = FpsMetrics(fps = 0.0, droppedFrames = 0)

  private var windowStartNanos = 0L
  private var frameCount = 0
  private var windowDroppedFrames = 0
  private var windowId = 0L

  private val frameCallback = object : Choreographer.FrameCallback {
    override fun doFrame(frameTimeNanos: Long) {
      if (!isRunning) {
        return
      }

      if (windowStartNanos == 0L) {
        windowStartNanos = frameTimeNanos
      }

      if (dropTracker.onFrame(frameTimeNanos)) {
        windowDroppedFrames += 1
      }

      frameCount += 1

      val elapsedNanos = frameTimeNanos - windowStartNanos
      if (elapsedNanos >= ONE_SECOND_NANOS) {
        val rawFps = (frameCount * ONE_SECOND_NANOS.toDouble()) / elapsedNanos.toDouble()
        val roundedFps = round(rawFps * 10.0) / 10.0

        windowId += 1
        latestMetrics = FpsMetrics(
          fps = roundedFps,
          droppedFrames = windowDroppedFrames,
          windowId = windowId,
        )

        windowStartNanos = frameTimeNanos
        frameCount = 0
        windowDroppedFrames = 0
      }

      Choreographer.getInstance().postFrameCallback(this)
    }
  }

  override fun start() {
    runOnMainThread {
      if (isRunning) {
        return@runOnMainThread
      }

      isRunning = true
      resetWindowState()
      Choreographer.getInstance().postFrameCallback(frameCallback)
    }
  }

  override fun stop() {
    runOnMainThread {
      if (!isRunning) {
        return@runOnMainThread
      }

      isRunning = false
      Choreographer.getInstance().removeFrameCallback(frameCallback)
      resetWindowState()
      latestMetrics = FpsMetrics(fps = 0.0, droppedFrames = 0)
    }
  }

  override fun getLatestMetrics(): FpsMetrics = latestMetrics

  private fun resetWindowState() {
    windowStartNanos = 0L
    frameCount = 0
    windowDroppedFrames = 0
    dropTracker.reset()
  }

  private fun runOnMainThread(action: () -> Unit) {
    if (Looper.myLooper() == Looper.getMainLooper()) {
      action()
    } else {
      mainHandler.post(action)
    }
  }

  companion object {
    private const val ONE_SECOND_NANOS = 1_000_000_000L
  }
}
