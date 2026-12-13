package com.qatelemetrytool.telemetry

import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.os.Handler
import android.os.HandlerThread
import kotlin.math.round

/**
 * Lightweight game FPS monitor using a tiny 32x32 VirtualDisplay + ImageReader.
 * Counts SurfaceFlinger frame callbacks without copying or reading pixels on CPU.
 */
class VirtualDisplayFpsMonitor(
  private val mediaProjection: MediaProjection,
  private val onProjectionStopped: (() -> Unit)? = null,
) : FpsSource {

  private val dropTracker = FrameDropTracker()

  private var workerThread: HandlerThread? = null
  private var workerHandler: Handler? = null
  private var imageReader: ImageReader? = null
  private var virtualDisplay: VirtualDisplay? = null

  @Volatile
  private var isRunning = false

  @Volatile
  private var latestMetrics = FpsMetrics(fps = 0.0, droppedFrames = 0)

  @Volatile
  private var lastCallbackNanos = 0L

  private var windowStartNanos = 0L
  private var windowFrameCount = 0
  private var windowDroppedFrames = 0
  private var windowId = 0L

  private val projectionCallback = object : MediaProjection.Callback() {
    override fun onStop() {
      stop()
      onProjectionStopped?.invoke()
    }
  }

  override fun start() {
    if (isRunning) {
      return
    }

    isRunning = true
    windowStartNanos = 0L
    windowFrameCount = 0
    windowDroppedFrames = 0
    lastCallbackNanos = System.nanoTime()
    dropTracker.reset()

    val thread = HandlerThread("QaVirtualDisplayFps").apply { start() }
    val handler = Handler(thread.looper)
    workerThread = thread
    workerHandler = handler

    mediaProjection.registerCallback(projectionCallback, handler)

    val reader = ImageReader.newInstance(
      VIRTUAL_WIDTH,
      VIRTUAL_HEIGHT,
      PixelFormat.RGBA_8888,
      MAX_IMAGES,
    )
    reader.setOnImageAvailableListener(
      { activeReader ->
        val image = activeReader.acquireLatestImage()
        if (image != null) {
          image.close()
          onFrameReceived(System.nanoTime())
        }
      },
      handler,
    )
    imageReader = reader

    virtualDisplay = mediaProjection.createVirtualDisplay(
      VIRTUAL_DISPLAY_NAME,
      VIRTUAL_WIDTH,
      VIRTUAL_HEIGHT,
      VIRTUAL_DPI,
      DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
      reader.surface,
      null,
      handler,
    )
  }

  override fun stop() {
    if (!isRunning) {
      return
    }
    isRunning = false

    try {
      virtualDisplay?.release()
    } catch (_: Exception) {
      // Virtual display already released.
    }
    virtualDisplay = null

    try {
      imageReader?.setOnImageAvailableListener(null, null)
      imageReader?.close()
    } catch (_: Exception) {
      // Image reader already closed.
    }
    imageReader = null

    try {
      mediaProjection.unregisterCallback(projectionCallback)
      mediaProjection.stop()
    } catch (_: Exception) {
      // Media projection already stopped.
    }

    workerThread?.quitSafely()
    workerThread = null
    workerHandler = null

    dropTracker.reset()
    latestMetrics = FpsMetrics(fps = 0.0, droppedFrames = 0)
  }

  override fun getLatestMetrics(): FpsMetrics {
    if (!isRunning) {
      return FpsMetrics(fps = 0.0, droppedFrames = 0)
    }

    val idleNanos = System.nanoTime() - lastCallbackNanos
    if (idleNanos > STALE_FRAME_TIMEOUT_NANOS) {
      return FpsMetrics(fps = 0.0, droppedFrames = 0)
    }

    return latestMetrics
  }

  private fun onFrameReceived(nowNanos: Long) {
    if (!isRunning) {
      return
    }

    lastCallbackNanos = nowNanos

    if (windowStartNanos == 0L) {
      windowStartNanos = nowNanos
    }

    if (dropTracker.onFrame(nowNanos)) {
      windowDroppedFrames += 1
    }

    windowFrameCount += 1

    val elapsedNanos = nowNanos - windowStartNanos
    if (elapsedNanos >= ONE_SECOND_NANOS) {
      val rawFps = (windowFrameCount * ONE_SECOND_NANOS.toDouble()) / elapsedNanos.toDouble()
      val roundedFps = round(rawFps * 10.0) / 10.0

      windowId += 1
      latestMetrics = FpsMetrics(
        fps = roundedFps,
        droppedFrames = windowDroppedFrames,
        windowId = windowId,
      )

      windowStartNanos = nowNanos
      windowFrameCount = 0
      windowDroppedFrames = 0
    }
  }

  companion object {
    private const val VIRTUAL_DISPLAY_NAME = "QATelemetryGameFps"
    private const val VIRTUAL_WIDTH = 32
    private const val VIRTUAL_HEIGHT = 32
    private const val VIRTUAL_DPI = 1
    private const val MAX_IMAGES = 2
    private const val ONE_SECOND_NANOS = 1_000_000_000L
    private const val STALE_FRAME_TIMEOUT_NANOS = 1_500_000_000L
  }
}
