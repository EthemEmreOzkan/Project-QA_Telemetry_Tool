package com.qatelemetrytool.overlay

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

class OverlaySessionStore(context: Context) {

  private val prefs = context.applicationContext.getSharedPreferences(
    PREFS_NAME,
    Context.MODE_PRIVATE,
  )

  @Synchronized
  fun enqueue(session: RecordedOverlaySession): Int {
    val array = readArray()
    val item = JSONObject().apply {
      put("gameName", session.gameName)
      put("levelName", session.levelName)
      put("result", session.result)
      put("durationSec", session.durationSec)
      put("avgFps", session.avgFps)
      put("droppedFrames", session.droppedFrames)
      put("avgTempC", session.avgTempC)
      put("maxTempC", session.maxTempC)
      put("avgRamMb", session.avgRamMb)
      put("qaNotes", session.qaNotes)
    }
    array.put(item)
    prefs.edit().putString(KEY_PENDING_SESSIONS, array.toString()).apply()
    return array.length()
  }

  @Synchronized
  fun consumeAll(): List<RecordedOverlaySession> {
    val array = readArray()
    if (array.length() == 0) {
      return emptyList()
    }

    val sessions = ArrayList<RecordedOverlaySession>(array.length())
    for (index in 0 until array.length()) {
      val obj = array.optJSONObject(index) ?: continue
      sessions.add(
        RecordedOverlaySession(
          gameName = obj.optString("gameName", "QA Game"),
          levelName = obj.optString("levelName", "Level 1"),
          result = obj.optString("result", OverlaySessionRecorder.RESULT_WIN),
          durationSec = obj.optInt("durationSec", 1),
          avgFps = obj.optDouble("avgFps", 0.0),
          droppedFrames = obj.optInt("droppedFrames", 0),
          avgTempC = obj.optDouble("avgTempC", 0.0),
          maxTempC = obj.optDouble("maxTempC", 0.0),
          avgRamMb = obj.optInt("avgRamMb", 0),
          qaNotes = obj.optString("qaNotes", ""),
        ),
      )
    }

    prefs.edit().remove(KEY_PENDING_SESSIONS).apply()
    return sessions
  }

  private fun readArray(): JSONArray {
    val raw = prefs.getString(KEY_PENDING_SESSIONS, null) ?: return JSONArray()
    return try {
      JSONArray(raw)
    } catch (_: Exception) {
      JSONArray()
    }
  }

  companion object {
    private const val PREFS_NAME = "qa_telemetry_overlay_queue"
    private const val KEY_PENDING_SESSIONS = "pending_sessions"
  }
}
