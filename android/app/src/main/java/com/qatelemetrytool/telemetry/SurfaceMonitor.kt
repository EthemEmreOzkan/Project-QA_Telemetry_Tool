package com.qatelemetrytool.telemetry

import android.content.ComponentName
import android.content.Context
import android.content.ServiceConnection
import android.content.pm.PackageManager
import android.os.IBinder
import rikka.shizuku.Shizuku
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

object SurfaceAccess {
  fun status(): String = try {
    when {
      !Shizuku.pingBinder() -> "offline"
      Shizuku.checkSelfPermission() != PackageManager.PERMISSION_GRANTED -> "permission"
      else -> "ready"
    }
  } catch (_: Exception) {
    "offline"
  }
}

class SurfaceMonitor(context: Context) : ServiceConnection {
  private val args = Shizuku.UserServiceArgs(ComponentName(context, SurfaceReader::class.java))
    .processNameSuffix("surface").daemon(false).version(1)
  private val worker = Executors.newSingleThreadScheduledExecutor()
  private val frames = SurfaceFrames()
  @Volatile private var reader: ISurfaceReader? = null
  @Volatile private var bound = false
  @Volatile private var stopped = false
  private var bindTime = 0L
  @Volatile private var lastReading = SurfaceReading()
  @Volatile private var updatedAt = System.nanoTime()
  val latest: SurfaceReading
    get() = if (System.nanoTime() - updatedAt > 2_500_000_000L) {
      lastReading.copy(fps = null, reason = "Yanıt bekleniyor")
    } else {
      lastReading
    }

  override fun onServiceConnected(name: ComponentName, service: IBinder) {
    if (!stopped) reader = ISurfaceReader.Stub.asInterface(service)
  }

  override fun onServiceDisconnected(name: ComponentName) {
    reader = null
    bound = false
  }

  fun start() {
    worker.scheduleWithFixedDelay({
      lastReading = try {
        poll()
      } catch (_: Exception) {
        disconnect()
        frames.unavailable("Bağlantı kesildi")
      }
      updatedAt = System.nanoTime()
    }, 0, 450, TimeUnit.MILLISECONDS)
  }

  private fun poll(): SurfaceReading {
    when (SurfaceAccess.status()) {
      "offline" -> return frames.unavailable("Shizuku kapalı")
      "permission" -> return frames.unavailable("Shizuku izni yok")
    }
    val service = reader
    if (service == null) {
      if (bound && System.nanoTime() - bindTime > 8_000_000_000L) {
        disconnect()
        return frames.unavailable("Servis yanıt vermedi")
      }
      connect()
      return frames.unavailable("Bağlanıyor")
    }
    val response = service.sample() ?: return frames.unavailable("Veri yok")
    if ('\n' !in response) return frames.unavailable(response)
    return frames.accept(response.substringBefore('\n'), response.substringAfter('\n'), System.nanoTime())
  }

  @Synchronized private fun connect() {
    if (stopped || bound) return
    bindTime = System.nanoTime()
    Shizuku.bindUserService(args, this)
    bound = true
  }

  @Synchronized private fun disconnect() {
    reader = null
    if (bound) runCatching { Shizuku.unbindUserService(args, this, true) }
    bound = false
  }

  fun stop() {
    stopped = true
    worker.shutdownNow()
    disconnect()
  }
}
