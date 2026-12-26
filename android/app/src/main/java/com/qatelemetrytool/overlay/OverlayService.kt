package com.qatelemetrytool.overlay

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.PixelFormat
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.WindowManager
import com.qatelemetrytool.MainActivity
import com.qatelemetrytool.R
import com.qatelemetrytool.telemetry.HardwareMetricsReader
import com.qatelemetrytool.telemetry.SurfaceMonitor
import java.util.Locale
import kotlin.math.max
import kotlin.math.min

class OverlayService : Service() {

  private lateinit var windowManager: WindowManager
  private lateinit var hardwareMetricsReader: HardwareMetricsReader
  private lateinit var sessionStore: OverlaySessionStore
  private val fpsSource by lazy { SurfaceMonitor(this) }
  private val progress by lazy { getSharedPreferences("level_progress", MODE_PRIVATE) }

  private val panelSettings by lazy { getSharedPreferences("panel", MODE_PRIVATE) }
  private var resumeAfterNote = false
  private var note = ""
  private val sessionRecorder = OverlaySessionRecorder()
  private val mainHandler = Handler(Looper.getMainLooper())

  private var islandView: OverlayIslandView? = null
  private var windowParams: WindowManager.LayoutParams? = null
  private var currentGameName: String = DEFAULT_GAME_NAME

  private var lastHardwareTime = 0L
  private var cachedHardware: com.qatelemetrytool.telemetry.HardwareMetrics? = null
  private val clearFeedbackRunnable = Runnable {
    refreshStatusText()
  }

  private val telemetryTickRunnable = object : Runnable {
    override fun run() {
      if (!isRunning) {
        return
      }

      val fpsMetrics = fpsSource.latest
      val now = android.os.SystemClock.elapsedRealtime()
      val hardware = cachedHardware?.takeIf { now - lastHardwareTime < 1000L }
        ?: hardwareMetricsReader.readAll().also {
          lastHardwareTime = now
          cachedHardware = it
          sessionRecorder.recordHardwareSample(it)
        }

      val drops = if (sessionRecorder.isActive()) {
        sessionRecorder.getDropsSoFar(fpsMetrics)
      } else {
        fpsMetrics.drops.toInt()
      }

      islandView?.updateTelemetry(
        fps = fpsMetrics,
        hardware = hardware,
        isRecording = sessionRecorder.isActive(),
        elapsedFormatted = formatElapsed(sessionRecorder.getElapsedSeconds()),
        dropsCount = drops,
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
    if (!Settings.canDrawOverlays(this)) {
      stopSelf()
      return START_NOT_STICKY
    }

    val providedGameName = intent?.getStringExtra(EXTRA_GAME_NAME)?.trim()
    if (!providedGameName.isNullOrEmpty()) {
      currentGameName = providedGameName
    }

    startForegroundNotification()
    if (islandView == null) {
      sessionRecorder.selectLevel(progress.getInt(currentGameName, 1))
      attachIslandView()
      fpsSource.start()
    }

    if (!isRunning) {
      isRunning = true
      mainHandler.post(telemetryTickRunnable)
      OverlayEventBus.notifyStateChanged(true)
    }

    syncIslandRecordingUi()
    refreshStatusText()
    return START_NOT_STICKY
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onDestroy() {
    isRunning = false
    mainHandler.removeCallbacks(telemetryTickRunnable)
    mainHandler.removeCallbacks(clearFeedbackRunnable)
    noteDialog?.dismiss()
    fpsSource.stop()
    detachIslandView()
    OverlayEventBus.notifyStateChanged(false)

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
      stopForeground(STOP_FOREGROUND_REMOVE)
    } else {
      @Suppress("DEPRECATION")
      stopForeground(true)
    }
    super.onDestroy()
  }

  private fun attachIslandView() {
    val overlayType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
    } else {
      @Suppress("DEPRECATION")
      WindowManager.LayoutParams.TYPE_PHONE
    }

    val screenWidth = resources.displayMetrics.widthPixels
    val params = WindowManager.LayoutParams(
      WindowManager.LayoutParams.WRAP_CONTENT,
      WindowManager.LayoutParams.WRAP_CONTENT,
      overlayType,
      WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
      PixelFormat.TRANSLUCENT,
    ).apply {
      gravity = Gravity.TOP or Gravity.START
      x = panelSettings.getInt("x", max(dp(12), (screenWidth - dp(220)) / 2))
      y = panelSettings.getInt("y", dp(44))
    }

    val createdIsland = OverlayIslandView(
      context = this,
      onLevelSelected = { number ->
        sessionRecorder.selectLevel(number)
        saveProgress()
        syncIslandRecordingUi()
        refreshStatusText()
      },
      targetFps = panelSettings.getInt("fps.$currentGameName", 60),
      onTargetChanged = { panelSettings.edit().putInt("fps.$currentGameName", it).apply() },
      onDragEnd = { panelSettings.edit().putInt("x", params.x).putInt("y", params.y).apply() },
      onPause = {
        if (sessionRecorder.isPaused()) sessionRecorder.resume(fpsSource.latest)
        else sessionRecorder.pause(fpsSource.latest)
        syncIslandRecordingUi()
        refreshStatusText()
      },
      onRestart = {
        sessionRecorder.cancel()
        handleStartLevelPress()
      },
      onCancel = {
        sessionRecorder.cancel()
        note = ""
        syncIslandRecordingUi()
        refreshStatusText()
      },
      onNote = { showNoteEditor() },
      onStartLevel = { handleStartLevelPress() },
      onFinishLevel = { result -> handleFinishLevelPress(result) },
      onCloseOverlay = { stopSelf() },
      onDragStart = { Pair(params.x, params.y) },
      onDragBy = { targetX, targetY -> updateIslandPosition(targetX, targetY) },
    )

    windowParams = params
    islandView = createdIsland
    createdIsland.rootView.addOnLayoutChangeListener { _, l, top, r, b, oldL, oldTop, oldR, oldB ->
      if (r - l != oldR - oldL || b - top != oldB - oldTop) {
        createdIsland.rootView.post { updateIslandPosition(params.x, params.y) }
      }
    }
    windowManager.addView(createdIsland.rootView, params)
  }

  private fun updateIslandPosition(targetX: Int, targetY: Int) {
    val params = windowParams ?: return
    val island = islandView ?: return
    val metrics = resources.displayMetrics
    val maxX = max(dp(8), metrics.widthPixels - island.rootView.width - dp(8))
    val maxY = max(dp(24), metrics.heightPixels - island.rootView.height - dp(24))

    params.x = min(maxX, max(dp(8), targetX))
    params.y = min(maxY, max(dp(24), targetY))
    windowManager.updateViewLayout(island.rootView, params)
  }

  private fun detachIslandView() {
    val view = islandView?.rootView ?: return
    try {
      windowManager.removeView(view)
    } catch (_: IllegalArgumentException) {
      // View already removed.
    }
    islandView = null
    windowParams = null
  }

  private fun showNoteEditor() {
    if (!sessionRecorder.isActive()) return
    resumeAfterNote = !sessionRecorder.isPaused()
    sessionRecorder.pause(fpsSource.latest)
    val input = android.widget.EditText(this).apply {
      setText(note)
      setSelection(note.length)
      hint = "Kısa not"
      setTextColor(android.graphics.Color.WHITE)
      setHintTextColor(android.graphics.Color.LTGRAY)
      maxLines = 4
      filters = arrayOf(android.text.InputFilter.LengthFilter(500))
    }
    val dialog = android.app.AlertDialog.Builder(this, android.R.style.Theme_Material_Dialog_Alert)
      .setTitle("Deneme notu")
      .setView(input)
      .setPositiveButton("Kaydet") { _, _ -> note = input.text.toString().trim() }
      .setNegativeButton("Vazgeç", null)
      .create()
    dialog.window?.setType(windowParams?.type ?: return)
    dialog.setOnDismissListener {
      noteDialog = null
      if (resumeAfterNote && isRunning) sessionRecorder.resume(fpsSource.latest)
      syncIslandRecordingUi()
      refreshStatusText()
    }
    noteDialog = dialog
    dialog.show()
    input.requestFocus()
    dialog.window?.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE)
  }

  private var noteDialog: android.app.AlertDialog? = null

  private fun handleStartLevelPress() {
    note = ""
    mainHandler.removeCallbacks(clearFeedbackRunnable)
    lastHardwareTime = 0L
    sessionRecorder.startLevel(
      configuredGameName = currentGameName,
      fps = fpsSource.latest,
    )
    syncIslandRecordingUi()
    refreshStatusText()
  }

  private fun handleFinishLevelPress(result: String) {
    val recorded = sessionRecorder.finishLevel(
      result = result,
      finalFps = fpsSource.latest,
      note = note,
      fallbackHardware = hardwareMetricsReader.readAll(),
    ) ?: return

    saveProgress()
    val pendingCount = sessionStore.enqueue(recorded)
    OverlayEventBus.notifySessionsAvailable(pendingCount)

    syncIslandRecordingUi()

    val fpsSummary = if (recorded.avgFps > 0.0) {
      "${recorded.avgFps} FPS • ${recorded.droppedFrames} drop"
    } else {
      "FPS ölçülmedi"
    }
    islandView?.updateStatusMessage(
      "✓ ${recorded.levelName} (${recorded.result}) • $fpsSummary",
    )
    mainHandler.removeCallbacks(clearFeedbackRunnable)
    mainHandler.postDelayed(clearFeedbackRunnable, FEEDBACK_DURATION_MS)
  }

  private fun syncIslandRecordingUi() {
    val levelName = sessionRecorder.getCurrentLevelName()
    val shortLevel = levelName.replace("Level ", "L")
    islandView?.updateRecordingState(
      isRecording = sessionRecorder.isActive(),
      paused = sessionRecorder.isPaused(),
      gameName = currentGameName,
      currentLevelName = levelName,
      levelNumberLabel = shortLevel,
    )
  }

  private fun refreshStatusText() {
    islandView?.updateStatusMessage(when {
      sessionRecorder.isPaused() -> "Duraklatıldı"
      sessionRecorder.isActive() -> if (note.isBlank()) "Kaydediliyor" else "Not eklendi"
      else -> "Hazır"
    })
  }

  private fun saveProgress() {
    progress.edit().putInt(currentGameName, sessionRecorder.currentLevel()).apply()
  }

  private fun startForegroundNotification() {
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
      .setContentTitle("QA Telemetry Island")
      .setContentText("$currentGameName • Canlı oyun telemetrisi aktif")
      .setSmallIcon(R.mipmap.ic_launcher)
      .setContentIntent(pendingIntent)
      .setOngoing(true)
      .build()

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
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
      "QA Telemetry Island",
      NotificationManager.IMPORTANCE_LOW,
    ).apply {
      description = "Oyun üzerinde yüzen QA telemetri adası"
    }
    manager.createNotificationChannel(channel)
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
    private const val DEFAULT_GAME_NAME = "QA Game"
    private const val NOTIFICATION_CHANNEL_ID = "qa_telemetry_overlay_channel"
    private const val NOTIFICATION_ID = 4101
    private const val TICK_INTERVAL_MS = 350L
    private const val FEEDBACK_DURATION_MS = 3000L

    @Volatile
    var isRunning: Boolean = false
      private set
  }
}
