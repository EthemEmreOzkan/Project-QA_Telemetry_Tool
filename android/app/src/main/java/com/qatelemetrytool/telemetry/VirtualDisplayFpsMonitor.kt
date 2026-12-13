package com.qatelemetrytool.telemetry

import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.Image
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.os.Handler
import android.os.HandlerThread

/**
 * Lightweight game FPS monitor using a tiny 32x32 mirrored VirtualDisplay + ImageReader.
 * Every composited frame that reaches the mirror is counted; pixels are never read.
 */
class VirtualDisplayFpsMonitor(
  private val mediaProjection: MediaProjection,
  private val onProjectionStopped: (() -> Unit)? = null,
) : FpsSource {

  override val isGameFps = true

  private val counter = FrameStatsCounter()

  private var workerThread: HandlerThread? = null
  private var imageReader: ImageReader? = null
  private var virtualDisplay: VirtualDisplay? = null

  @Volatile
  private var isRunning = false

  private val projectionCallback = object : MediaProjection.Callback() {
    override fun onStop() {
      stop()
      onProjectionStopped?.invoke()
    }
  }

  @Synchronized
  override fun start() {
    if (isRunning) {
      return
    }

    isRunning = true
    counter.reset()

    val thread = HandlerThread(WORKER_THREAD_NAME).apply { start() }
    val handler = Handler(thread.looper)
    workerThread = thread

    mediaProjection.registerCallback(projectionCallback, handler)

    val reader = ImageReader.newInstance(
      VIRTUAL_WIDTH,
      VIRTUAL_HEIGHT,
      PixelFormat.RGBA_8888,
      MAX_IMAGES,
    )
    reader.setOnImageAvailableListener(
      { activeReader -> drainAvailableImages(activeReader) },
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

  @Synchronized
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
  }

  override fun getLatestMetrics(): FpsMetrics = counter.snapshot(System.nanoTime())

  private fun drainAvailableImages(reader: ImageReader) {
    while (isRunning) {
      val image = acquireNextImageSafely(reader) ?: return
      val sourceNanos = image.timestamp
      image.close()
      counter.onFrame(arrivalNanos = System.nanoTime(), sourceNanos = sourceNanos)
    }
  }

  private fun acquireNextImageSafely(reader: ImageReader): Image? =
    try {
      reader.acquireNextImage()
    } catch (_: IllegalStateException) {
      null
    }

  companion object {
    private const val WORKER_THREAD_NAME = "QaVirtualDisplayFps"
    private const val VIRTUAL_DISPLAY_NAME = "QATelemetryGameFps"
    private const val VIRTUAL_WIDTH = 32
    private const val VIRTUAL_HEIGHT = 32
    private const val VIRTUAL_DPI = 1
    private const val MAX_IMAGES = 4
  }
}
