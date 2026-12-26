package com.qatelemetrytool.overlay

import android.content.Context
import android.content.Intent
import com.qatelemetrytool.telemetry.SurfaceAccess
import rikka.shizuku.Shizuku
import android.net.Uri
import android.os.Build
import android.provider.Settings
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule

class OverlayModule(
  reactContext: ReactApplicationContext,
) : ReactContextBaseJavaModule(reactContext), OverlayEventListener {

  private val sessionStore = OverlaySessionStore(reactContext.applicationContext)
  init {
    OverlayEventBus.addListener(this)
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
      startOverlayService(gameName = gameName)
      promise.resolve(true)
    } catch (error: Exception) {
      promise.reject(ERROR_CODE_START, error.message, error)
    }
  }

  private fun managerIntent(): Intent? =
    reactApplicationContext.packageManager.getLaunchIntentForPackage(SHIZUKU_PACKAGE)

  @ReactMethod
  fun openShizuku(promise: Promise) {
    try {
      val intent = managerIntent()
      if (intent == null) {
        promise.resolve(false)
        return
      }
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      reactApplicationContext.startActivity(intent)
      promise.resolve(true)
    } catch (_: Exception) {
      promise.resolve(false)
    }
  }

  @ReactMethod
  fun fpsAccess(promise: Promise) {
    val status = SurfaceAccess.status()
    val missing = status == "offline" && managerIntent() == null
    promise.resolve(if (missing) "missing" else status)
  }

  @ReactMethod
  fun requestFpsAccess(promise: Promise) {
    try {
      if (SurfaceAccess.status() == "permission") Shizuku.requestPermission(4102)
      promise.resolve(SurfaceAccess.status())
    } catch (_: Exception) {
      promise.resolve("offline")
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
    super.invalidate()
  }

  private fun startOverlayService(gameName: String) {
    val serviceIntent = Intent(reactApplicationContext, OverlayService::class.java).apply {
      putExtra(OverlayService.EXTRA_GAME_NAME, gameName)
    }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      reactApplicationContext.startForegroundService(serviceIntent)
    } else {
      reactApplicationContext.startService(serviceIntent)
    }
  }

  companion object {
    private const val SHIZUKU_PACKAGE = "moe.shizuku.privileged.api"
    const val MODULE_NAME = "OverlayModule"
    const val EVENT_OVERLAY_STATE_CHANGED = "onOverlayStateChanged"
    const val EVENT_OVERLAY_SESSIONS_AVAILABLE = "onOverlaySessionsAvailable"

    private const val ERROR_CODE_PERMISSION = "OVERLAY_PERMISSION_ERROR"
    private const val ERROR_CODE_START = "OVERLAY_START_ERROR"
    private const val ERROR_CODE_STOP = "OVERLAY_STOP_ERROR"
    private const val ERROR_CODE_SESSIONS = "OVERLAY_SESSIONS_ERROR"
  }
}
