package com.qatelemetrytool.telemetry

import androidx.annotation.Keep
import kotlin.system.exitProcess

/** Runs as a Shizuku user service. IPC accepts no commands or arguments. */
@Keep
class SurfaceReader : ISurfaceReader.Stub() {
  private var selected = ""
  private var owner = ""
  private var lastRefresh = 0L
  private val component = Regex("""\bu\d+\s+([\w.]+)/""")
  private val spaces = Regex("\\s+")

  private fun dump(vararg args: String): String {
    val process = ProcessBuilder("/system/bin/dumpsys", "-t", "1", *args)
      .redirectErrorStream(true).start()
    return try {
      val output = process.inputStream.bufferedReader().use { it.readText() }
      if (output.contains("Permission Denial", true)) throw SecurityException()
      output
    } finally {
      process.destroy()
    }
  }

  private fun focusedPackage(): String? {
    val windows = dump("window", "displays").lineSequence().toList()
    for (field in listOf("mCurrentFocus=", "mFocusedApp=")) {
      windows.firstOrNull { field in it }?.let { line ->
        component.find(line)?.let { return it.groupValues[1] }
      }
    }
    val resumed = dump("activity", "activities").lineSequence()
      .firstOrNull { "mResumedActivity" in it || "topResumedActivity" in it }
    return resumed?.let { component.find(it)?.groupValues?.get(1) }
  }

  private fun recent(output: String): Boolean {
    val now = System.nanoTime()
    return output.lineSequence().any {
      val timestamp = it.trim().split(spaces).getOrNull(1)?.toLongOrNull()
      timestamp != null && timestamp in (now - 1_500_000_000L)..now
    }
  }

  override fun sample(): String = try {
    readSurface()
  } catch (_: SecurityException) {
    "Sistem izni yok"
  } catch (_: Exception) {
    "Veri okunamadı"
  }

  private fun readSurface(): String {
    val target = focusedPackage() ?: return "Odak bulunamadı"
    if (target == "com.qatelemetrytool") return "Oyuna geçin"
    val now = System.nanoTime()
    if (owner == target && selected.isNotEmpty() && now - lastRefresh < 4_000_000_000L) {
      val output = dump("SurfaceFlinger", "--latency", selected)
      if (recent(output)) return selected + "\n" + output
    }
    owner = target
    selected = ""
    lastRefresh = now
    val packagePattern = Regex("""(?<![\w.])${Regex.escape(target)}(?![\w.])""")
    val candidates = dump("SurfaceFlinger", "--list").lineSequence()
      .filter { packagePattern.containsMatchIn(it) }
      .filterNot { it.contains("Splash Screen") || it.contains("InputSink") || it.contains("Background for") }
      .sortedByDescending {
        (if ("SurfaceView" in it) 4 else 0) + (if ("BLAST" in it) 2 else 0) +
          (if ("/" in it) 1 else 0)
      }.take(6).toList()
    for (layer in candidates) {
      val output = dump("SurfaceFlinger", "--latency", layer)
      if (recent(output)) {
        selected = layer
        return layer + "\n" + output
      }
    }
    return if (candidates.isEmpty()) "Katman bulunamadı" else "Yeni kare yok"
  }

  override fun destroy() {
    exitProcess(0)
  }
}
