package com.qatelemetrytool.telemetry

/** A cumulative timeline, excluding gaps where the target could not be observed. */
data class SurfaceReading(
  val fps: Double? = null,
  val frames: Long = 0,
  val durationNs: Long = 0,
  val drops: Long = 0,
  val reason: String = "Bağlanıyor",
)

class SurfaceFrames {
  private val counter = FrameStatsCounter()
  private var priorDrops = 0L
  private var layer = ""
  private var lastTime = 0L
  private var firstTime = 0L
  private var reading = SurfaceReading()
  private val spaces = Regex("\\s+")

  fun unavailable(reason: String): SurfaceReading {
    layer = ""
    lastTime = 0
    counter.reset()
    priorDrops = 0
    reading = reading.copy(fps = null, reason = reason)
    return reading
  }

  fun accept(name: String, output: String, now: Long): SurfaceReading {
    // SurfaceFlinger columns: desired present, actual present, frame ready.
    val times = output.lineSequence().mapNotNull { line ->
      val columns = line.trim().split(spaces)
      if (columns.size != 3) null else columns[1].toLongOrNull()
    }.filter { it in 1..now }.distinct().sorted().toList()
    val newest = times.lastOrNull() ?: return unavailable("Kare verisi yok")
    if (now - newest > 1_500_000_000L) return unavailable("Görüntü sabit")
    if (layer != name || lastTime < times.first()) {
      unavailable("Ölçülüyor")
      layer = name
      // Discard history from before attachment. Never count a full buffer twice.
      firstTime = newest
      lastTime = newest
      counter.onFrame(newest, newest)
      return reading
    }
    if (newest <= lastTime) return reading
    val fresh = times.filter { it > lastTime }
    fresh.forEach { counter.onFrame(it, it) }
    val metrics = counter.snapshot(newest)
    val ready = newest - firstTime >= 250_000_000L
    reading = reading.copy(
      fps = if (ready) metrics.fps else null,
      frames = reading.frames + fresh.size,
      durationNs = reading.durationNs + (newest - lastTime),
      drops = reading.drops + metrics.totalDrops - priorDrops,
      reason = if (ready) "" else "Ölçülüyor",
    )
    priorDrops = metrics.totalDrops
    lastTime = newest
    return reading
  }
}
