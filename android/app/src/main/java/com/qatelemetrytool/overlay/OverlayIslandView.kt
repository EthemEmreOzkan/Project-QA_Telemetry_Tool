package com.qatelemetrytool.overlay

import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.widget.LinearLayout
import android.widget.TextView
import com.qatelemetrytool.telemetry.SurfaceReading
import com.qatelemetrytool.telemetry.HardwareMetrics
import java.util.Locale
import kotlin.math.abs

class OverlayIslandView(
  private val context: Context,
  private var targetFps: Int,
  private val onTargetChanged: (Int) -> Unit,
  private val onDragEnd: () -> Unit,
  private val onPause: () -> Unit,
  private val onRestart: () -> Unit,
  private val onCancel: () -> Unit,
  private val onNote: () -> Unit,
  private val onLevelSelected: (Int) -> Unit,
  private val onStartLevel: () -> Unit,
  private val onFinishLevel: (String) -> Unit,
  private val onCloseOverlay: () -> Unit,
  private val onDragBy: (dx: Int, dy: Int) -> Unit,
  private val onDragStart: () -> Pair<Int, Int>,
) {

  private val ink = Color.WHITE
  private val muted = Color.parseColor("#CBCBD0")
  private val surface = Color.parseColor("#E6000000")
  private val raised = Color.parseColor("#C62C2C2E")
  private val negative = Color.parseColor("#FF827C")
  private val green = Color.parseColor("#68E39C")
  private val amber = Color.parseColor("#FFD56C")
  private var isExpanded = false
  private var level = 1
  private var paused = false
  private var shortName = "L1"
  private val targets = listOf(30, 60, 90, 120)

  val rootView = column()
  private val capsule = row()
  private val panel = column()
  private val quick = row()
  private val top = label("— FPS", ink, 13f)
  private val bottom = label("L1    00:00", muted, 13f)
  private val title = label("", ink, 15f)
  private val status = label("", muted, 12f)
  private val performance = label("", ink, 15f)
  private val hardwareLine = label("", muted, 12f)
  private val selector = row()
  private val levelLabel = label("", ink, 16f)
  private val start = button("Başlat", Color.BLACK, ink) { onStartLevel() }
  private val target = button("") {
    targetFps = targets[(targets.indexOf(targetFps) + 1) % targets.size]
    updateTarget()
    onTargetChanged(targetFps)
  }
  private val actions = column()
  private val pauseButton = button("Duraklat") { onPause() }
  private val confirmation = column()
  private val confirmText = label("", ink, 14f)
  private var pending: (() -> Unit)? = null

  init {
    capsule.background = createShape(surface, raised, 27, 1)
    val readings = column()
    readings.addView(top, -1, dp(22))
    readings.addView(bottom, -1, dp(22))
    capsule.setPadding(dp(8), dp(5), dp(6), dp(5))
    capsule.addView(readings, dp(144), -2)
    attachDragGesture(readings)
    quick.addView(button("WIN", green) { onFinishLevel("WIN") }, dp(48), dp(44))
    quick.addView(button("LOSE", negative) { onFinishLevel("LOSE") }, dp(50), dp(44))
    capsule.addView(quick)
    rootView.addView(capsule)

    panel.background = createShape(surface, raised, 23, 1)
    panel.setPadding(dp(10), dp(6), dp(10), dp(10))
    val header = row()
    title.ellipsize = android.text.TextUtils.TruncateAt.END
    title.gravity = Gravity.CENTER_VERTICAL
    attachDragGesture(title)
    header.addView(title, weighted())
    header.addView(button("−") { setExpanded(false) }, dp(44), dp(44))
    header.addView(button("×", negative) {
      if (actions.visibility == View.VISIBLE || pending != null) confirm("Kaydı silip paneli kapat?", onCloseOverlay)
      else onCloseOverlay()
    }, dp(44), dp(44))
    panel.addView(header)
    panel.addView(performance, -1, dp(28))
    panel.addView(hardwareLine, -1, dp(22))
    panel.addView(status, -1, dp(23))

    selector.addView(button("−") { onLevelSelected((level - 1).coerceAtLeast(1)) }, weighted())
    selector.addView(levelLabel, weighted(2.5f))
    selector.addView(button("+") { if (level < Int.MAX_VALUE) onLevelSelected(level + 1) }, weighted())
    panel.addView(selector)
    updateTarget()
    panel.addView(target, -1, dp(44))
    panel.addView(start, LinearLayout.LayoutParams(-1, dp(46)).apply { topMargin = dp(6) })

    val first = row()
    first.addView(pauseButton, weighted())
    first.addView(button("Hızlı not") { onNote() }, weighted())
    actions.addView(first)
    val second = row()
    second.addView(button("Yeniden başlat") { confirm("Bu deneme sıfırlansın mı?", onRestart) }, weighted(1.5f))
    second.addView(button("İptal") { confirm("Deneme silinsin mi?", onCancel) }, weighted())
    actions.addView(second)
    val results = row()
    results.addView(button("LOSE", negative) { onFinishLevel("LOSE") }, weighted())
    results.addView(button("WIN", green) { onFinishLevel("WIN") }, weighted())
    actions.addView(results)
    panel.addView(actions)

    confirmation.addView(confirmText, -1, dp(42))
    val choices = row()
    choices.addView(button("Vazgeç") { dismissConfirmation() }, weighted())
    choices.addView(button("Onayla", negative) {
      val action = pending
      dismissConfirmation()
      action?.invoke()
    }, weighted())
    confirmation.addView(choices)
    panel.addView(confirmation)
    rootView.addView(panel, dp(292), -2)
    setExpanded(false)
  }

  private fun updateTarget() {
    target.text = "Hedef    $targetFps FPS    ›"
  }

  private fun confirm(message: String, action: () -> Unit) {
    pending = action
    confirmText.text = message
    confirmation.visibility = View.VISIBLE
    actions.visibility = View.GONE
  }

  private fun dismissConfirmation() {
    if (pending != null) actions.visibility = View.VISIBLE
    pending = null
    confirmation.visibility = View.GONE
  }

  private fun setExpanded(expanded: Boolean) {
    dismissConfirmation()
    isExpanded = expanded
    capsule.visibility = if (expanded) View.GONE else View.VISIBLE
    panel.visibility = if (expanded) View.VISIBLE else View.GONE
  }

  fun updateRecordingState(
    isRecording: Boolean, paused: Boolean, gameName: String,
    currentLevelName: String, levelNumberLabel: String,
  ) {
    title.text = gameName
    this.paused = paused
    shortName = levelNumberLabel
    level = levelNumberLabel.drop(1).toIntOrNull() ?: 1
    levelLabel.text = currentLevelName
    pauseButton.text = if (paused) "Devam et" else "Duraklat"
    selector.visibility = if (isRecording) View.GONE else View.VISIBLE
    start.visibility = selector.visibility
    target.visibility = selector.visibility
    actions.visibility = if (isRecording) View.VISIBLE else View.GONE
    quick.visibility = actions.visibility
    if (isRecording && !paused) setExpanded(false)
  }

  fun updateStatusMessage(message: String) {
    status.text = message
  }

  fun updateTelemetry(
    fps: SurfaceReading, hardware: HardwareMetrics, isRecording: Boolean,
    elapsedFormatted: String, dropsCount: Int,
  ) {
    val value = fps.fps
    val color = when {
      value == null -> muted
      value >= targetFps * 0.95 -> green
      value >= targetFps * 0.80 -> amber
      else -> negative
    }
    val fpsText = value?.let { String.format(Locale.US, "%.0f FPS", it) } ?: fps.reason
    val temp = String.format(Locale.US, "%.1f°C", hardware.batteryTempC)
    top.text = if (value != null) "$fpsText     $temp" else fpsText
    top.setTextColor(color)
    val clock = if (paused) "Ⅱ $elapsedFormatted" else elapsedFormatted
    bottom.text = "$shortName      $clock"
    performance.text = "$shortName    $fpsText    $clock"
    performance.setTextColor(color)
    val drops = if (value == null || !isRecording) "—" else dropsCount.toString()
    hardwareLine.text = String.format(Locale.US, "%s    •    %.1f GB    •    %s drop",
      temp, hardware.usedRamMb / 1024.0, drops)
  }

  private fun column() = LinearLayout(context).apply { orientation = LinearLayout.VERTICAL }
  private fun row() = LinearLayout(context).apply { gravity = Gravity.CENTER }
  private fun weighted(weight: Float = 1f) = LinearLayout.LayoutParams(0, dp(44), weight).apply {
    setMargins(dp(2), dp(1), dp(2), dp(1))
  }

  private fun label(value: String, tint: Int, size: Float) = TextView(context).apply {
    text = value
    gravity = Gravity.CENTER
    setTextColor(tint)
    textSize = size
    setSingleLine()
    typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
  }

  private fun button(value: String, tint: Int = ink, fill: Int = raised, action: () -> Unit) =
    label(value, tint, 13f).apply {
      background = createShape(fill, fill, 13, 0)
      setOnClickListener { action() }
    }

  private fun attachDragGesture(dragHandle: View) {
    var startPos = Pair(0, 0)
    var initialTouchX = 0f
    var initialTouchY = 0f
    var moved = false

    dragHandle.setOnTouchListener { _, event ->
      when (event.action) {
        MotionEvent.ACTION_DOWN -> {
          startPos = onDragStart()
          initialTouchX = event.rawX
          initialTouchY = event.rawY
          moved = false
          true
        }
        MotionEvent.ACTION_MOVE -> {
          val dx = event.rawX - initialTouchX
          val dy = event.rawY - initialTouchY
          if (abs(dx) > DRAG_SLOP_PX || abs(dy) > DRAG_SLOP_PX) {
            moved = true
          }
          onDragBy(startPos.first + dx.toInt(), startPos.second + dy.toInt())
          true
        }
        MotionEvent.ACTION_UP -> {
          if (moved) onDragEnd()
          if (!moved && !isExpanded) {
            setExpanded(true)
          }
          true
        }
        else -> false
      }
    }
  }

  private fun createShape(
    fillColor: Int,
    strokeColor: Int,
    radiusDp: Int,
    strokeWidthDp: Int,
  ): GradientDrawable =
    GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = dp(radiusDp).toFloat()
      setColor(fillColor)
      if (strokeWidthDp > 0) {
        setStroke(dp(strokeWidthDp), strokeColor)
      }
    }

  private fun dp(value: Int): Int =
    TypedValue.applyDimension(
      TypedValue.COMPLEX_UNIT_DIP,
      value.toFloat(),
      context.resources.displayMetrics,
    ).toInt()

  companion object {
    private const val DRAG_SLOP_PX = 8f

  }
}
