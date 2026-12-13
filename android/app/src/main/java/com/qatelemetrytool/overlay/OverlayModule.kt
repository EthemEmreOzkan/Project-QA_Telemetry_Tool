package com.qatelemetrytool.overlay

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.facebook.react.bridge.ActivityEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule

class OverlayModule(
  reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext), OverlayEventListener, ActivityEventListener {

  private val sessionStore = OverlaySessionStore(reactContext.applicationContext)
  private var pendingCapturePromise: Promise? = null
  private var pendingGameName: String = ""

  init {
    OverlayEventBus.addListener(this)
    reactContext.addActivityEventListener(this)
  }

  override fun getName(): String = MODULE_NAME

  @ReactMethod
  fun hasOverlayPermission(promise: Promise) {
    promise.resolve(Settings.canDrawOverlays(reactApplicationContext))
  }

  @ReactMethod
  fun requestOverlayPermission(promise: Promise) {
    try {
      val intent = Intent(
        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
        Uri.parse("package:${reactApplicationContext.packageName}"),
      ).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      reactApplicationContext.startActivity(intent)
      promise.resolve(true)
    } catch (error: Exception) {
      promise.reject(ERROR_CODE_PERMISSION, error.message, error)
    }
  }

  @ReactMethod
  fun startOverlay(gameName: String, promise: Promise) {
    if (!Settings.canDrawOverlays(reactApplicationContext)) {
      promise.resolve(false)
      return
    }

    try {
      startOverlayService(gameName = gameName, useMediaProjection = false)
      promise.resolve(true)
    } catch (error: Exception) {
      promise.reject(ERROR_CODE_START, error.message, error)
    }
  }

  @ReactMethod
  fun requestScreenCaptureAndStartOverlay(gameName: String, promise: Promise) {
    if (!Settings.canDrawOverlays(reactApplicationContext)) {
      promise.resolve(false)
      return
    }

    val activity = reactApplicationContext.currentActivity
    if (activity == null) {
      promise.reject(ERROR_CODE_CAPTURE, "Aktif ekran bulunamadı.")
      return
    }

    val projectionManager =
      reactApplicationContext.getSystemService(Context.MEDIA_PROJECTION_SERVICE)
        as? MediaProjectionManager
    if (projectionManager == null) {
      promise.reject(ERROR_CODE_CAPTURE, "MediaProjection desteklenmiyor.")
      return
    }

    pendingCapturePromise = promise
    pendingGameName = gameName

    try {
      val captureIntent = projectionManager.createScreenCaptureIntent()
      activity.startActivityForResult(captureIntent, REQUEST_CODE_SCREEN_CAPTURE)
    } catch (error: Exception) {
      pendingCapturePromise = null
      promise.reject(ERROR_CODE_CAPTURE, error.message, error)
    }
  }

  @ReactMethod
  fun stopOverlay(promise: Promise) {
    try {
      val serviceIntent = Intent(reactApplicationContext, OverlayService::class.java)
      reactApplicationContext.stopService(serviceIntent)
      promise.resolve(true)
    } catch (error: Exception) {
      promise.reject(ERROR_CODE_STOP, error.message, error)
    }
  }

  @ReactMethod
  fun isOverlayRunning(promise: Promise) {
    promise.resolve(OverlayService.isRunning)
  }

  @ReactMethod
  fun consumePendingSessions(promise: Promise) {
    try {
      val pending = sessionStore.consumeAll()
      val resultArray = Arguments.createArray()

      for (session in pending) {
        val map = Arguments.createMap().apply {
          putString("gameName", session.gameName)
          putString("levelName", session.levelName)
          putString("result", session.result)
          putInt("durationSec", session.durationSec)
          putDouble("avgFps", session.avgFps)
          putInt("droppedFrames", session.droppedFrames)
          putDouble("avgTempC", session.avgTempC)
          putDouble("maxTempC", session.maxTempC)
          putInt("avgRamMb", session.avgRamMb)
          putString("qaNotes", session.qaNotes)
        }
        resultArray.pushMap(map)
      }

      promise.resolve(resultArray)
    } catch (error: Exception) {
      promise.reject(ERROR_CODE_SESSIONS, error.message, error)
    }
  }

  @ReactMethod
  fun addListener(eventName: String) {
    // Required by React Native NativeEventEmitter.
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    // Required by React Native NativeEventEmitter.
  }

  override fun onActivityResult(
    activity: Activity,
    requestCode: Int,
    resultCode: Int,
    data: Intent?,
  ) {
    if (requestCode != REQUEST_CODE_SCREEN_CAPTURE) {
      return
    }

    val promise = pendingCapturePromise ?: return
    pendingCapturePromise = null

    if (resultCode == Activity.RESULT_OK && data != null) {
      try {
        MediaProjectionGrantHolder.set(resultCode, data)
        startOverlayService(gameName = pendingGameName, useMediaProjection = true)
        promise.resolve(true)
      } catch (error: Exception) {
        MediaProjectionGrantHolder.clear()
        promise.reject(ERROR_CODE_START, error.message, error)
      }
    } else {
      promise.resolve(false)
    }
  }

  override fun onNewIntent(intent: Intent) {
    // Not used by screen capture result flow.
  }

  override fun onOverlayStateChanged(isRunning: Boolean) {
    if (!reactApplicationContext.hasActiveReactInstance()) {
      return
    }

    val payload = Arguments.createMap().apply {
      putBoolean("isRunning", isRunning)
    }

    reactApplicationContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit(EVENT_OVERLAY_STATE_CHANGED, payload)
  }

  override fun onOverlaySessionsAvailable(pendingCount: Int) {
    if (!reactApplicationContext.hasActiveReactInstance()) {
      return
    }

    val payload = Arguments.createMap().apply {
      putInt("count", pendingCount)
    }

    reactApplicationContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit(EVENT_OVERLAY_SESSIONS_AVAILABLE, payload)
  }

  override fun invalidate() {
    OverlayEventBus.removeListener(this)
    reactApplicationContext.removeActivityEventListener(this)
    pendingCapturePromise = null
    super.invalidate()
  }

  private fun startOverlayService(gameName: String, useMediaProjection: Boolean) {
    val serviceIntent = Intent(reactApplicationContext, OverlayService::class.java).apply {
      putExtra(OverlayService.EXTRA_GAME_NAME, gameName)
      putExtra(OverlayService.EXTRA_USE_MEDIA_PROJECTION, useMediaProjection)
    }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      reactApplicationContext.startForegroundService(serviceIntent)
    } else {
      reactApplicationContext.startService(serviceIntent)
    }
  }

  companion object {
    const val MODULE_NAME = "OverlayModule"
    const val EVENT_OVERLAY_STATE_CHANGED = "onOverlayStateChanged"
    const val EVENT_OVERLAY_SESSIONS_AVAILABLE = "onOverlaySessionsAvailable"

    private const val REQUEST_CODE_SCREEN_CAPTURE = 4102
    private const val ERROR_CODE_PERMISSION = "OVERLAY_PERMISSION_ERROR"
    private const val ERROR_CODE_CAPTURE = "OVERLAY_CAPTURE_ERROR"
    private const val ERROR_CODE_START = "OVERLAY_START_ERROR"
    private const val ERROR_CODE_STOP = "OVERLAY_STOP_ERROR"
    private const val ERROR_CODE_SESSIONS = "OVERLAY_SESSIONS_ERROR"
  }
}
