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
import android.media.projection.MediaProjectionManager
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
import com.qatelemetrytool.telemetry.FpsMonitor
import com.qatelemetrytool.telemetry.FpsSource
import com.qatelemetrytool.telemetry.HardwareMetricsReader
import com.qatelemetrytool.telemetry.VirtualDisplayFpsMonitor
import java.util.Locale
import kotlin.math.max
import kotlin.math.min

class OverlayService : Service() {

  private lateinit var windowManager: WindowManager
  private lateinit var hardwareMetricsReader: HardwareMetricsReader
  private lateinit var sessionStore: OverlaySessionStore
  private var fpsSource: FpsSource = FpsMonitor()
  private var isUsingGameFpsMode = false

  private val sessionRecorder = OverlaySessionRecorder()
  private val mainHandler = Handler(Looper.getMainLooper())

  private var islandView: OverlayIslandView? = null
  private var windowParams: WindowManager.LayoutParams? = null
  private var currentGameName: String = DEFAULT_GAME_NAME

  private val clearFeedbackRunnable = Runnable {
    refreshStatusText()
  }

  private val telemetryTickRunnable = object : Runnable {
    override fun run() {
      if (!isRunning) {
        return
      }

      val fpsMetrics = fpsSource.getLatestMetrics()
      val hardware = hardwareMetricsReader.readAll()

      if (sessionRecorder.isActive()) {
        sessionRecorder.recordHardwareSample(hardware)
      }

      val drops = if (sessionRecorder.isActive()) {
        sessionRecorder.getDropsSoFar(fpsMetrics)
      } else {
        fpsMetrics.totalDrops.toInt()
      }

      islandView?.updateTelemetry(
        fps = fpsMetrics,
        hardware = hardware,
        isGameFpsMode = isUsingGameFpsMode,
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

    if (islandView == null) {
      attachIslandView()
    }

    configureFpsSource(grant)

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
    fpsSource.stop()
    MediaProjectionGrantHolder.clear()
    sessionRecorder.reset()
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

  private fun configureFpsSource(grant: MediaProjectionGrant?) {
    val previousMetrics = fpsSource.getLatestMetrics()
    fpsSource.stop()

    val projectionSource = createProjectionSource(grant)
    if (projectionSource != null) {
      fpsSource = projectionSource
      isUsingGameFpsMode = true
    } else {
      fpsSource = FpsMonitor()
      isUsingGameFpsMode = false
    }
    fpsSource.start()

    sessionRecorder.onFpsSourceChanged(
      previous = previousMetrics,
      next = fpsSource.getLatestMetrics(),
      nextIsGameFps = isUsingGameFpsMode,
    )
  }

  private fun createProjectionSource(grant: MediaProjectionGrant?): FpsSource? {
    if (grant == null) {
      return null
    }

    val projectionManager =
      getSystemService(Context.MEDIA_PROJECTION_SERVICE) as? MediaProjectionManager
        ?: return null
    val mediaProjection =
      projectionManager.getMediaProjection(grant.resultCode, grant.data) ?: return null

    return VirtualDisplayFpsMonitor(
      mediaProjection = mediaProjection,
      onProjectionStopped = {
        mainHandler.post {
          if (isRunning) {
            switchToChoreographerFallback()
          }
        }
      },
    )
  }

  private fun switchToChoreographerFallback() {
    if (!isUsingGameFpsMode) {
      return
    }

    val previousMetrics = fpsSource.getLatestMetrics()
    isUsingGameFpsMode = false
    fpsSource = FpsMonitor()
    fpsSource.start()

    sessionRecorder.onFpsSourceChanged(
      previous = previousMetrics,
      next = fpsSource.getLatestMetrics(),
      nextIsGameFps = false,
    )
    refreshStatusText()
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
      x = max(dp(12), (screenWidth - dp(230)) / 2)
      y = dp(44)
    }

    val createdIsland = OverlayIslandView(
      context = this,
      onStartLevel = { handleStartLevelPress() },
      onFinishLevel = { result -> handleFinishLevelPress(result) },
      onCloseOverlay = { stopSelf() },
      onDragStart = { Pair(params.x, params.y) },
      onDragBy = { targetX, targetY -> updateIslandPosition(targetX, targetY) },
    )

    windowParams = params
    islandView = createdIsland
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

  private fun handleStartLevelPress() {
    mainHandler.removeCallbacks(clearFeedbackRunnable)
    sessionRecorder.startLevel(
      configuredGameName = currentGameName,
      fps = fpsSource.getLatestMetrics(),
      isGameFps = isUsingGameFpsMode,
    )
    syncIslandRecordingUi()
    refreshStatusText()
  }

  private fun handleFinishLevelPress(result: String) {
    val recorded = sessionRecorder.finishLevel(
      result = result,
      finalFps = fpsSource.getLatestMetrics(),
      fallbackHardware = hardwareMetricsReader.readAll(),
    ) ?: return

    val pendingCount = sessionStore.enqueue(recorded)
    OverlayEventBus.notifySessionsAvailable(pendingCount)

    syncIslandRecordingUi()

    val fpsSummary = if (recorded.avgFps > 0.0) {
      "${recorded.avgFps} FPS • ${recorded.droppedFrames} drop"
    } else {
      "FPS kapalı"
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
      gameName = currentGameName,
      currentLevelName = levelName,
      levelNumberLabel = shortLevel,
    )
  }

  private fun refreshStatusText() {
    val modeLabel = if (isUsingGameFpsMode) "Gerçek Oyun FPS" else "Hafif Mod"
    val status = if (sessionRecorder.isActive()) {
      "${sessionRecorder.getCurrentLevelName()} kayıtta • $modeLabel"
    } else {
      "${sessionRecorder.getCurrentLevelName()} hazır • $modeLabel"
    }
    islandView?.updateStatusMessage(status)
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
      .setContentTitle("QA Telemetry Island")
      .setContentText("$currentGameName • Canlı oyun telemetrisi aktif")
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
    const val EXTRA_USE_MEDIA_PROJECTION = "extra_use_media_projection"
    private const val DEFAULT_GAME_NAME = "QA Game"
    private const val NOTIFICATION_CHANNEL_ID = "qa_telemetry_overlay_channel"
    private const val NOTIFICATION_ID = 4101
    private const val TICK_INTERVAL_MS = 750L
    private const val FEEDBACK_DURATION_MS = 3000L

    @Volatile
    var isRunning: Boolean = false
      private set
  }
}
