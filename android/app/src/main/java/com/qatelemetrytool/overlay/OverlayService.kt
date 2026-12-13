package com.qatelemetrytool.overlay

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView
import com.qatelemetrytool.MainActivity
import com.qatelemetrytool.R
import com.qatelemetrytool.telemetry.FpsMonitor
import com.qatelemetrytool.telemetry.FpsSource
import com.qatelemetrytool.telemetry.HardwareMetricsReader
import com.qatelemetrytool.telemetry.VirtualDisplayFpsMonitor
import java.util.Locale

class OverlayService : Service() {

  private lateinit var windowManager: WindowManager
  private lateinit var hardwareMetricsReader: HardwareMetricsReader
  private lateinit var sessionStore: OverlaySessionStore
  private var fpsSource: FpsSource = FpsMonitor()
  private var isUsingGameFpsMode = false

  private val sessionRecorder = OverlaySessionRecorder()
  private val mainHandler = Handler(Looper.getMainLooper())

  private var overlayRoot: View? = null
  private var windowParams: WindowManager.LayoutParams? = null
  private var metricsTextView: TextView? = null
  private var statusTextView: TextView? = null
  private var startButton: TextView? = null
  private var activeControlsRow: LinearLayout? = null
  private var timerTextView: TextView? = null

  private var currentGameName: String = DEFAULT_GAME_NAME

  private val clearFeedbackRunnable = Runnable {
    updateStatusLabel()
  }

  private val telemetryTickRunnable = object : Runnable {
    override fun run() {
      if (!isRunning) {
        return
      }

      val fpsMetrics = fpsSource.getLatestMetrics()
      val hardware = hardwareMetricsReader.readAll()

      if (sessionRecorder.isActive()) {
        sessionRecorder.recordSample(fpsMetrics, hardware)
        timerTextView?.text = formatElapsed(sessionRecorder.getElapsedSeconds())
      }

      val modeTag = if (isUsingGameFpsMode) "GAME" else "UI"
      val dropCount = if (sessionRecorder.isActive()) {
        sessionRecorder.getTotalDroppedFrames()
      } else {
        fpsMetrics.droppedFrames
      }
      val headroomSuffix = hardware.thermalHeadroom?.let {
        String.format(Locale.US, " • TH:%.2f", it)
      } ?: ""

      metricsTextView?.text = String.format(
        Locale.US,
        "[%s] %.1f FPS (%dd) • %.1f°C • %dMB%s",
        modeTag,
        fpsMetrics.fps,
        dropCount,
        hardware.batteryTempC,
        hardware.usedRamMb,
        headroomSuffix,
      )

      mainHandler.postDelayed(this, TICK_INTERVAL_MS)
    }
  }

  override fun onCreate() {
    super.onCreate()
    windowManager = getSystemService(Context.WINDOW_SERVICE) as WindowManager
    hardwareMetricsReader = HardwareMetricsReader(this)
    sessionStore = OverlaySessionStore(this)
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val wantsMediaProjection =
      intent?.getBooleanExtra(EXTRA_USE_MEDIA_PROJECTION, false) == true
    val grant = if (wantsMediaProjection) MediaProjectionGrantHolder.consume() else null

    startForegroundNotification(includeMediaProjection = grant != null)

    if (!Settings.canDrawOverlays(this)) {
      stopSelf()
      return START_NOT_STICKY
    }

    val providedGameName = intent?.getStringExtra(EXTRA_GAME_NAME)?.trim()
    if (!providedGameName.isNullOrEmpty()) {
      currentGameName = providedGameName
    }

    if (overlayRoot == null) {
      attachOverlayView()
    }

    configureFpsSource(grant)

    if (!isRunning) {
      isRunning = true
      mainHandler.post(telemetryTickRunnable)
      OverlayEventBus.notifyStateChanged(true)
    }

    updateStatusLabel()
    return START_NOT_STICKY
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onDestroy() {
    isRunning = false
    mainHandler.removeCallbacks(telemetryTickRunnable)
    mainHandler.removeCallbacks(clearFeedbackRunnable)
    fpsSource.stop()
    MediaProjectionGrantHolder.clear()
    sessionRecorder.reset()
    detachOverlayView()
    OverlayEventBus.notifyStateChanged(false)

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
      stopForeground(STOP_FOREGROUND_REMOVE)
    } else {
      @Suppress("DEPRECATION")
      stopForeground(true)
    }
    super.onDestroy()
  }

  private fun configureFpsSource(grant: MediaProjectionGrant?) {
    fpsSource.stop()

    if (grant != null) {
      val projectionManager =
        getSystemService(Context.MEDIA_PROJECTION_SERVICE) as? MediaProjectionManager
      val mediaProjection =
        projectionManager?.getMediaProjection(grant.resultCode, grant.data)

      if (mediaProjection != null) {
        isUsingGameFpsMode = true
        fpsSource = VirtualDisplayFpsMonitor(
          mediaProjection = mediaProjection,
          onProjectionStopped = {
            mainHandler.post {
              if (isRunning) {
                switchToChoreographerFallback()
              }
            }
          },
        )
        fpsSource.start()
        return
      }
    }

    isUsingGameFpsMode = false
    fpsSource = FpsMonitor()
    fpsSource.start()
  }

  private fun switchToChoreographerFallback() {
    if (!isUsingGameFpsMode) {
      return
    }
    isUsingGameFpsMode = false
    fpsSource = FpsMonitor()
    fpsSource.start()
    updateStatusLabel()
  }

  private fun startForegroundNotification(includeMediaProjection: Boolean) {
    createNotificationChannelIfNeeded()

    val launchIntent = Intent(this, MainActivity::class.java).apply {
      flags = Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP
    }
    val pendingIntent = PendingIntent.getActivity(
      this,
      0,
      launchIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )

    val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      Notification.Builder(this, NOTIFICATION_CHANNEL_ID)
    } else {
      @Suppress("DEPRECATION")
      Notification.Builder(this)
    }

    val notification = builder
      .setContentTitle("QA Telemetry Overlay")
      .setContentText("Canlı FPS, drop, sıcaklık ve level takibi aktif")
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentIntent(pendingIntent)
      .setOngoing(true)
      .build()

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      val serviceType = if (includeMediaProjection) {
        ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE or
          ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
      } else {
        ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
      }
      startForeground(NOTIFICATION_ID, notification, serviceType)
    } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && includeMediaProjection) {
      startForeground(
        NOTIFICATION_ID,
        notification,
        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION,
      )
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }
  }

  private fun createNotificationChannelIfNeeded() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      return
    }

    val manager = getSystemService(NotificationManager::class.java) ?: return
    val channel = NotificationChannel(
      NOTIFICATION_CHANNEL_ID,
      "QA Telemetry Overlay",
      NotificationManager.IMPORTANCE_LOW,
    ).apply {
      description = "Oyun üzerinde yüzen QA telemetri kontrol paneli"
    }
    manager.createNotificationChannel(channel)
  }

  private fun attachOverlayView() {
    val overlayType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
    } else {
      @Suppress("DEPRECATION")
      WindowManager.LayoutParams.TYPE_PHONE
    }

    val params = WindowManager.LayoutParams(
      WindowManager.LayoutParams.WRAP_CONTENT,
      WindowManager.LayoutParams.WRAP_CONTENT,
      overlayType,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
      PixelFormat.TRANSLUCENT,
    ).apply {
      gravity = Gravity.TOP or Gravity.START
      x = dp(16)
      y = dp(96)
    }

    val root = buildOverlayLayout(params)
    windowParams = params
    overlayRoot = root
    windowManager.addView(root, params)
  }

  private fun detachOverlayView() {
    val view = overlayRoot ?: return
    try {
      windowManager.removeView(view)
    } catch (_: IllegalArgumentException) {
      // View was already detached by the window manager.
    }
    overlayRoot = null
    windowParams = null
  }

  private fun buildOverlayLayout(params: WindowManager.LayoutParams): View {
    val container = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      background = createRoundedBackground(
        Color.parseColor("#E6121820"),
        Color.parseColor("#3B82F6"),
        14,
      )
      setPadding(dp(12), dp(10), dp(12), dp(10))
    }

    val headerRow = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
    }

    val metricsLabel = TextView(this).apply {
      text = "-- FPS • --°C • -- MB"
      setTextColor(Color.parseColor("#F3F4F6"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f)
      setTypeface(typeface, Typeface.BOLD)
    }
    metricsTextView = metricsLabel

    val closeButton = TextView(this).apply {
      text = "✕"
      setTextColor(Color.parseColor("#9CA3AF"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
      setTypeface(typeface, Typeface.BOLD)
      gravity = Gravity.CENTER
      setPadding(dp(12), dp(4), dp(4), dp(4))
      setOnClickListener { stopSelf() }
    }

    headerRow.addView(
      metricsLabel,
      LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f),
    )
    headerRow.addView(closeButton)
    attachDragListener(headerRow, params)

    val statusLabel = TextView(this).apply {
      setTextColor(Color.parseColor("#9CA3AF"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
      setPadding(0, dp(4), 0, dp(8))
    }
    statusTextView = statusLabel

    val startLevelButton = createActionButton(
      label = "Start ${sessionRecorder.getCurrentLevelName()}",
      fillColor = Color.parseColor("#3B82F6"),
    ).apply {
      setOnClickListener { handleStartLevelPress() }
    }
    startButton = startLevelButton

    val recordingRow = LinearLayout(this).apply {
      orientation = LinearLayout.HORIZONTAL
      gravity = Gravity.CENTER_VERTICAL
      visibility = View.GONE
    }

    val elapsedView = TextView(this).apply {
      text = "00:00"
      setTextColor(Color.parseColor("#F59E0B"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
      setTypeface(typeface, Typeface.BOLD)
      setPadding(0, 0, dp(10), 0)
    }
    timerTextView = elapsedView

    val winButton = createActionButton(
      label = "WIN",
      fillColor = Color.parseColor("#16A34A"),
    ).apply {
      setOnClickListener { handleFinishLevelPress(OverlaySessionRecorder.RESULT_WIN) }
    }

    val loseButton = createActionButton(
      label = "LOSE",
      fillColor = Color.parseColor("#DC2626"),
    ).apply {
      setOnClickListener { handleFinishLevelPress(OverlaySessionRecorder.RESULT_LOSE) }
    }

    recordingRow.addView(elapsedView)
    recordingRow.addView(
      winButton,
      LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.WRAP_CONTENT,
        LinearLayout.LayoutParams.WRAP_CONTENT,
      ).apply { marginEnd = dp(8) },
    )
    recordingRow.addView(loseButton)
    activeControlsRow = recordingRow

    container.addView(headerRow)
    container.addView(statusLabel)
    container.addView(startLevelButton)
    container.addView(recordingRow)

    updateStatusLabel()
    return container
  }

  private fun handleStartLevelPress() {
    mainHandler.removeCallbacks(clearFeedbackRunnable)
    sessionRecorder.startLevel(currentGameName)
    timerTextView?.text = "00:00"
    startButton?.visibility = View.GONE
    activeControlsRow?.visibility = View.VISIBLE
    updateStatusLabel()
  }

  private fun handleFinishLevelPress(result: String) {
    val recorded = sessionRecorder.finishLevel(
      result = result,
      fallbackFps = fpsSource.getLatestMetrics(),
      fallbackHardware = hardwareMetricsReader.readAll(),
    ) ?: return

    val pendingCount = sessionStore.enqueue(recorded)
    OverlayEventBus.notifySessionsAvailable(pendingCount)

    activeControlsRow?.visibility = View.GONE
    startButton?.apply {
      text = "Start ${sessionRecorder.getCurrentLevelName()}"
      visibility = View.VISIBLE
    }

    statusTextView?.text =
      "${recorded.levelName} (${recorded.result}) • ${recorded.avgFps} FPS • ${recorded.droppedFrames} drop"
    mainHandler.removeCallbacks(clearFeedbackRunnable)
    mainHandler.postDelayed(clearFeedbackRunnable, FEEDBACK_DURATION_MS)
  }

  private fun updateStatusLabel() {
    val modeLabel = if (isUsingGameFpsMode) "Gerçek FPS" else "UI FPS"
    val label = if (sessionRecorder.isActive()) {
      "$currentGameName • ${sessionRecorder.getCurrentLevelName()} ($modeLabel)"
    } else {
      "$currentGameName • Hazır ($modeLabel)"
    }
    statusTextView?.text = label
  }

  private fun attachDragListener(targetView: View, params: WindowManager.LayoutParams) {
    var initialX = 0
    var initialY = 0
    var initialTouchX = 0f
    var initialTouchY = 0f

    targetView.setOnTouchListener { _, event ->
      when (event.action) {
        MotionEvent.ACTION_DOWN -> {
          initialX = params.x
          initialY = params.y
          initialTouchX = event.rawX
          initialTouchY = event.rawY
          true
        }
        MotionEvent.ACTION_MOVE -> {
          params.x = initialX + (event.rawX - initialTouchX).toInt()
          params.y = initialY + (event.rawY - initialTouchY).toInt()
          overlayRoot?.let { view ->
            windowManager.updateViewLayout(view, params)
          }
          true
        }
        else -> false
      }
    }
  }

  private fun createActionButton(label: String, fillColor: Int): TextView =
    TextView(this).apply {
      text = label
      setTextColor(Color.WHITE)
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
      setTypeface(typeface, Typeface.BOLD)
      gravity = Gravity.CENTER
      background = createRoundedBackground(fillColor, fillColor, 8)
      setPadding(dp(14), dp(8), dp(14), dp(8))
      minHeight = dp(36)
    }

  private fun createRoundedBackground(
    fillColor: Int,
    strokeColor: Int,
    radiusDp: Int,
  ): GradientDrawable =
    GradientDrawable().apply {
      shape = GradientDrawable.RECTANGLE
      cornerRadius = dp(radiusDp).toFloat()
      setColor(fillColor)
      setStroke(dp(1), strokeColor)
    }

  private fun formatElapsed(totalSeconds: Int): String {
    val minutes = totalSeconds / 60
    val seconds = totalSeconds % 60
    return String.format(Locale.US, "%02d:%02d", minutes, seconds)
  }

  private fun dp(value: Int): Int =
    TypedValue.applyDimension(
      TypedValue.COMPLEX_UNIT_DIP,
      value.toFloat(),
      resources.displayMetrics,
    ).toInt()

  companion object {
    const val EXTRA_GAME_NAME = "extra_game_name"
    const val EXTRA_USE_MEDIA_PROJECTION = "extra_use_media_projection"
    private const val DEFAULT_GAME_NAME = "QA Game"
    private const val NOTIFICATION_CHANNEL_ID = "qa_telemetry_overlay_channel"
    private const val NOTIFICATION_ID = 4101
    private const val TICK_INTERVAL_MS = 1000L
    private const val FEEDBACK_DURATION_MS = 3000L

    @Volatile
    var isRunning: Boolean = false
      private set
  }
}
