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
import com.qatelemetrytool.telemetry.FpsMetrics
import com.qatelemetrytool.telemetry.HardwareMetrics
import java.util.Locale
import kotlin.math.abs

class OverlayIslandView(
  private val context: Context,
  private val onStartLevel: () -> Unit,
  private val onFinishLevel: (String) -> Unit,
  private val onCloseOverlay: () -> Unit,
  private val onDragBy: (dx: Int, dy: Int) -> Unit,
  private val onDragStart: () -> Pair<Int, Int>,
) {

  val rootView: LinearLayout

  private var isExpanded = false

  private val capsuleRow: LinearLayout
  private val statusDot: View
  private val capsuleFpsValue: TextView
  private val capsuleFpsUnit: TextView
  private val capsuleTempValue: TextView
  private val capsuleQuickStartBtn: TextView
  private val capsuleRecordingGroup: LinearLayout
  private val capsuleTimerText: TextView
  private val expandChevronBtn: TextView

  private val expandedPod: LinearLayout
  private val podGameTitle: TextView
  private val tileFpsValue: TextView
  private val tileDropValue: TextView
  private val tileTempValue: TextView
  private val tileRamValue: TextView
  private val podStatusText: TextView
  private val podStartBtn: TextView
  private val podRecordingRow: LinearLayout
  private val podTimerText: TextView

  init {
    rootView = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
    }

    // 1. Compact Dynamic Island Capsule (default view)
    capsuleRow = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      background = createShape(COLOR_BG_ISLAND, COLOR_BORDER_IDLE, 999, 1)
      setPadding(dp(11), dp(6), dp(8), dp(6))
    }

    statusDot = View(context).apply {
      background = createShape(COLOR_EMERALD, COLOR_EMERALD, 999, 0)
    }
    capsuleRow.addView(statusDot, LinearLayout.LayoutParams(dp(8), dp(8)).apply {
      marginEnd = dp(7)
    })

    capsuleFpsValue = TextView(context).apply {
      text = "--"
      setTextColor(COLOR_TEXT_PRIMARY)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 13.5f)
      setTypeface(Typeface.MONOSPACE, Typeface.BOLD)
    }
    capsuleRow.addView(capsuleFpsValue)

    capsuleFpsUnit = TextView(context).apply {
      text = "FPS"
      setTextColor(COLOR_TEXT_MUTED)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 9.5f)
      setTypeface(typeface, Typeface.BOLD)
      setPadding(dp(3), dp(2), 0, 0)
    }
    capsuleRow.addView(capsuleFpsUnit)

    capsuleRow.addView(createVerticalDivider())

    capsuleTempValue = TextView(context).apply {
      text = "--°"
      setTextColor(COLOR_TEXT_SECONDARY)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
      setTypeface(Typeface.MONOSPACE, Typeface.BOLD)
    }
    capsuleRow.addView(capsuleTempValue)

    capsuleRow.addView(createVerticalDivider())

    capsuleQuickStartBtn = createPillButton("● L1", COLOR_PRIMARY_BG, COLOR_CYAN, 11f).apply {
      setPadding(dp(10), dp(4), dp(10), dp(4))
      setOnClickListener { onStartLevel() }
    }
    capsuleRow.addView(capsuleQuickStartBtn)

    capsuleRecordingGroup = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      visibility = View.GONE
    }

    capsuleTimerText = TextView(context).apply {
      text = "00:00"
      setTextColor(COLOR_AMBER)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
      setTypeface(Typeface.MONOSPACE, Typeface.BOLD)
      setPadding(0, 0, dp(6), 0)
    }
    capsuleRecordingGroup.addView(capsuleTimerText)

    val quickWinBtn = createPillButton("W", COLOR_WIN_BG, COLOR_EMERALD, 11f).apply {
      setPadding(dp(9), dp(4), dp(9), dp(4))
      setOnClickListener { onFinishLevel(OverlaySessionRecorder.RESULT_WIN) }
    }
    capsuleRecordingGroup.addView(
      quickWinBtn,
      LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.WRAP_CONTENT,
        LinearLayout.LayoutParams.WRAP_CONTENT,
      ).apply { marginEnd = dp(4) },
    )

    val quickLoseBtn = createPillButton("L", COLOR_LOSE_BG, COLOR_CRIMSON, 11f).apply {
      setPadding(dp(9), dp(4), dp(9), dp(4))
      setOnClickListener { onFinishLevel(OverlaySessionRecorder.RESULT_LOSE) }
    }
    capsuleRecordingGroup.addView(quickLoseBtn)

    capsuleRow.addView(capsuleRecordingGroup)

    expandChevronBtn = createCircleIconButton("▾", COLOR_SURFACE_ELEVATED, COLOR_TEXT_SECONDARY).apply {
      setOnClickListener { setExpanded(true) }
    }
    capsuleRow.addView(
      expandChevronBtn,
      LinearLayout.LayoutParams(dp(26), dp(26)).apply { marginStart = dp(6) },
    )

    attachDragGesture(capsuleRow)

    // 2. Expanded Studio Telemetry Pod
    expandedPod = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      visibility = View.GONE
      background = createShape(COLOR_BG_ISLAND, COLOR_BORDER_IDLE, 20, 1)
      setPadding(dp(12), dp(10), dp(12), dp(12))
    }

    val podHeader = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
    }

    val liveDot = View(context).apply {
      background = createShape(COLOR_CYAN, COLOR_CYAN, 999, 0)
    }
    podHeader.addView(liveDot, LinearLayout.LayoutParams(dp(7), dp(7)).apply {
      marginEnd = dp(6)
    })

    podGameTitle = TextView(context).apply {
      text = "QA Game"
      setTextColor(COLOR_TEXT_PRIMARY)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
      setTypeface(typeface, Typeface.BOLD)
      maxLines = 1
    }
    podHeader.addView(
      podGameTitle,
      LinearLayout.LayoutParams(dp(156), LinearLayout.LayoutParams.WRAP_CONTENT),
    )

    val collapseBtn = createCircleIconButton("▴", COLOR_SURFACE_ELEVATED, COLOR_CYAN).apply {
      setOnClickListener { setExpanded(false) }
    }
    podHeader.addView(
      collapseBtn,
      LinearLayout.LayoutParams(dp(26), dp(26)).apply { marginStart = dp(6) },
    )

    val closeBtn = createCircleIconButton("✕", COLOR_LOSE_BG, COLOR_CRIMSON).apply {
      setOnClickListener { onCloseOverlay() }
    }
    podHeader.addView(
      closeBtn,
      LinearLayout.LayoutParams(dp(26), dp(26)).apply { marginStart = dp(5) },
    )

    attachDragGesture(podHeader)
    expandedPod.addView(podHeader)

    // 2x2 Micro Instrument Grid
    val gridTopRow = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      setPadding(0, dp(9), 0, dp(6))
    }
    val fpsTile = createMetricTile("FPS")
    tileFpsValue = fpsTile.second
    val dropTile = createMetricTile("DROP")
    tileDropValue = dropTile.second

    gridTopRow.addView(
      fpsTile.first,
      LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
        marginEnd = dp(6)
      },
    )
    gridTopRow.addView(
      dropTile.first,
      LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f),
    )
    expandedPod.addView(gridTopRow)

    val gridBottomRow = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      setPadding(0, 0, 0, dp(8))
    }
    val tempTile = createMetricTile("TEMP")
    tileTempValue = tempTile.second
    val ramTile = createMetricTile("RAM")
    tileRamValue = ramTile.second

    gridBottomRow.addView(
      tempTile.first,
      LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
        marginEnd = dp(6)
      },
    )
    gridBottomRow.addView(
      ramTile.first,
      LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f),
    )
    expandedPod.addView(gridBottomRow)

    podStatusText = TextView(context).apply {
      text = "Level 1 hazır"
      setTextColor(COLOR_TEXT_SECONDARY)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 10.5f)
      setPadding(dp(2), 0, dp(2), dp(8))
    }
    expandedPod.addView(podStatusText)

    podStartBtn = createSolidButton("●  LEVEL 1 BAŞLAT", COLOR_SOLID_PRIMARY).apply {
      setOnClickListener { onStartLevel() }
    }
    expandedPod.addView(podStartBtn)

    podRecordingRow = LinearLayout(context).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      visibility = View.GONE
    }

    podTimerText = TextView(context).apply {
      text = "00:00"
      setTextColor(COLOR_AMBER)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
      setTypeface(Typeface.MONOSPACE, Typeface.BOLD)
      background = createShape(COLOR_SURFACE_ELEVATED, COLOR_AMBER_BORDER, 10, 1)
      setPadding(dp(10), dp(7), dp(10), dp(7))
    }
    podRecordingRow.addView(
      podTimerText,
      LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.WRAP_CONTENT,
        LinearLayout.LayoutParams.WRAP_CONTENT,
      ).apply { marginEnd = dp(6) },
    )

    val podWinBtn = createSolidButton("WIN", COLOR_SOLID_WIN).apply {
      setOnClickListener { onFinishLevel(OverlaySessionRecorder.RESULT_WIN) }
    }
    podRecordingRow.addView(
      podWinBtn,
      LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f).apply {
        marginEnd = dp(6)
      },
    )

    val podLoseBtn = createSolidButton("LOSE", COLOR_SOLID_LOSE).apply {
      setOnClickListener { onFinishLevel(OverlaySessionRecorder.RESULT_LOSE) }
    }
    podRecordingRow.addView(
      podLoseBtn,
      LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f),
    )

    expandedPod.addView(podRecordingRow)

    rootView.addView(capsuleRow)
    rootView.addView(expandedPod)
  }

  fun setExpanded(expanded: Boolean) {
    isExpanded = expanded
    capsuleRow.visibility = if (expanded) View.GONE else View.VISIBLE
    expandedPod.visibility = if (expanded) View.VISIBLE else View.GONE
  }

  fun updateRecordingState(
    isRecording: Boolean,
    gameName: String,
    currentLevelName: String,
    levelNumberLabel: String,
  ) {
    podGameTitle.text = gameName
    capsuleQuickStartBtn.text = "● $levelNumberLabel"
    podStartBtn.text = "●  ${currentLevelName.uppercase(Locale.US)} BAŞLAT"

    capsuleQuickStartBtn.visibility = if (isRecording) View.GONE else View.VISIBLE
    capsuleRecordingGroup.visibility = if (isRecording) View.VISIBLE else View.GONE

    podStartBtn.visibility = if (isRecording) View.GONE else View.VISIBLE
    podRecordingRow.visibility = if (isRecording) View.VISIBLE else View.GONE

    val borderColor = if (isRecording) COLOR_AMBER_BORDER else COLOR_BORDER_IDLE
    capsuleRow.background = createShape(COLOR_BG_ISLAND, borderColor, 999, 1)
    expandedPod.background = createShape(COLOR_BG_ISLAND, borderColor, 20, 1)
  }

  fun updateStatusMessage(message: String) {
    podStatusText.text = message
  }

  fun updateTelemetry(
    fps: FpsMetrics,
    hardware: HardwareMetrics,
    isGameFpsMode: Boolean,
    isRecording: Boolean,
    elapsedFormatted: String,
    dropsCount: Int,
  ) {
    val fpsRounded = String.format(Locale.US, "%.0f", fps.fps)
    val unitLabel = if (isGameFpsMode) "FPS" else "HZ"
    val fpsColor = when {
      !isGameFpsMode -> COLOR_CYAN
      fps.fps >= 42.0 -> COLOR_EMERALD
      fps.fps >= 26.0 -> COLOR_AMBER
      else -> COLOR_CRIMSON
    }

    val dotColor = if (isRecording) COLOR_AMBER else fpsColor
    statusDot.background = createShape(dotColor, dotColor, 999, 0)

    capsuleFpsValue.text = fpsRounded
    capsuleFpsValue.setTextColor(fpsColor)
    capsuleFpsUnit.text = unitLabel
    capsuleTempValue.text = String.format(Locale.US, "%.0f°", hardware.batteryTempC)

    if (isRecording) {
      capsuleTimerText.text = elapsedFormatted
      podTimerText.text = elapsedFormatted
    }

    tileFpsValue.text = if (isGameFpsMode) "$fpsRounded FPS" else "$fpsRounded Hz"
    tileFpsValue.setTextColor(fpsColor)

    tileDropValue.text = if (isGameFpsMode) "$dropsCount" else "—"
    tileDropValue.setTextColor(if (dropsCount > 0) COLOR_AMBER else COLOR_EMERALD)

    tileTempValue.text = String.format(Locale.US, "%.1f°C", hardware.batteryTempC)
    val ramGb = hardware.usedRamMb / 1024.0
    tileRamValue.text = String.format(Locale.US, "%.1f GB", ramGb)
  }

  private fun createMetricTile(label: String): Pair<LinearLayout, TextView> {
    val box = LinearLayout(context).apply {
      orientation = LinearLayout.VERTICAL
      background = createShape(COLOR_SURFACE_TILE, COLOR_BORDER_SUBTLE, 11, 1)
      setPadding(dp(10), dp(7), dp(10), dp(7))
    }

    val title = TextView(context).apply {
      text = label
      setTextColor(COLOR_TEXT_MUTED)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 9.5f)
      setTypeface(typeface, Typeface.BOLD)
    }

    val value = TextView(context).apply {
      text = "--"
      setTextColor(COLOR_TEXT_PRIMARY)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
      setTypeface(Typeface.MONOSPACE, Typeface.BOLD)
      setPadding(0, dp(2), 0, 0)
    }

    box.addView(title)
    box.addView(value)
    return Pair(box, value)
  }

  private fun createVerticalDivider(): View =
    View(context).apply {
      setBackgroundColor(COLOR_DIVIDER)
      layoutParams = LinearLayout.LayoutParams(dp(1), dp(14)).apply {
        marginStart = dp(8)
        marginEnd = dp(8)
      }
    }

  private fun createPillButton(
    label: String,
    bgColor: Int,
    textColor: Int,
    textSp: Float,
  ): TextView =
    TextView(context).apply {
      text = label
      setTextColor(textColor)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, textSp)
      setTypeface(typeface, Typeface.BOLD)
      gravity = Gravity.CENTER
      background = createShape(bgColor, textColor, 999, 1)
    }

  private fun createCircleIconButton(
    symbol: String,
    bgColor: Int,
    textColor: Int,
  ): TextView =
    TextView(context).apply {
      text = symbol
      setTextColor(textColor)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
      setTypeface(typeface, Typeface.BOLD)
      gravity = Gravity.CENTER
      background = createShape(bgColor, COLOR_BORDER_SUBTLE, 999, 1)
    }

  private fun createSolidButton(label: String, fillColor: Int): TextView =
    TextView(context).apply {
      text = label
      setTextColor(Color.WHITE)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
      setTypeface(typeface, Typeface.BOLD)
      gravity = Gravity.CENTER
      background = createShape(fillColor, fillColor, 10, 0)
      setPadding(dp(12), dp(8), dp(12), dp(8))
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

    private val COLOR_BG_ISLAND = Color.parseColor("#F2090D14")
    private val COLOR_SURFACE_TILE = Color.parseColor("#121A26")
    private val COLOR_SURFACE_ELEVATED = Color.parseColor("#1A2536")
    private val COLOR_BORDER_IDLE = Color.parseColor("#4D22D3EE")
    private val COLOR_BORDER_SUBTLE = Color.parseColor("#26384E")
    private val COLOR_AMBER_BORDER = Color.parseColor("#CCF59E0B")
    private val COLOR_DIVIDER = Color.parseColor("#24FFFFFF")

    private val COLOR_TEXT_PRIMARY = Color.parseColor("#F8FAFC")
    private val COLOR_TEXT_SECONDARY = Color.parseColor("#CBD5E1")
    private val COLOR_TEXT_MUTED = Color.parseColor("#64748B")

    private val COLOR_CYAN = Color.parseColor("#22D3EE")
    private val COLOR_EMERALD = Color.parseColor("#10B981")
    private val COLOR_AMBER = Color.parseColor("#F59E0B")
    private val COLOR_CRIMSON = Color.parseColor("#F43F5E")

    private val COLOR_PRIMARY_BG = Color.parseColor("#12364A")
    private val COLOR_WIN_BG = Color.parseColor("#0A3628")
    private val COLOR_LOSE_BG = Color.parseColor("#3B101C")

    private val COLOR_SOLID_PRIMARY = Color.parseColor("#0284C7")
    private val COLOR_SOLID_WIN = Color.parseColor("#059669")
    private val COLOR_SOLID_LOSE = Color.parseColor("#E11D48")
  }
}
