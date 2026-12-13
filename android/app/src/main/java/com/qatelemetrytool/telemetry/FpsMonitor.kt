package com.qatelemetrytool.telemetry

import android.os.Handler
import android.os.Looper
import android.view.Choreographer

/**
 * Counts this app's own display vsync callbacks.
 * It reports the screen refresh rate, NOT a game's FPS, hence [isGameFps] is false.
 */
class FpsMonitor : FpsSource {

  override val isGameFps = false

  private val mainHandler = Handler(Looper.getMainLooper())
  private val counter = FrameStatsCounter()

  @Volatile
  private var isRunning = false

  private val frameCallback = object : Choreographer.FrameCallback {
    override fun doFrame(frameTimeNanos: Long) {
      if (!isRunning) {
        return
      }

      counter.onFrame(arrivalNanos = frameTimeNanos, sourceNanos = frameTimeNanos)
      Choreographer.getInstance().postFrameCallback(this)
    }
  }

  override fun start() {
    runOnMainThread {
      if (isRunning) {
        return@runOnMainThread
      }

      counter.reset()
      isRunning = true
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
    }
  }

  override fun getLatestMetrics(): FpsMetrics = counter.snapshot(System.nanoTime())

  private fun runOnMainThread(action: () -> Unit) {
    if (Looper.myLooper() == Looper.getMainLooper()) {
      action()
    } else {
      mainHandler.post(action)
    }
  }
}
