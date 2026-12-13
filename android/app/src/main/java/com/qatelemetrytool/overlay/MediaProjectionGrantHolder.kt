package com.qatelemetrytool.overlay

import android.content.Intent

data class MediaProjectionGrant(
  val resultCode: Int,
  val data: Intent,
)

object MediaProjectionGrantHolder {

  @Volatile
  private var pendingGrant: MediaProjectionGrant? = null

  @Synchronized
  fun set(resultCode: Int, data: Intent) {
    pendingGrant = MediaProjectionGrant(resultCode, data)
  }

  @Synchronized
  fun consume(): MediaProjectionGrant? {
    val grant = pendingGrant
    pendingGrant = null
    return grant
  }

  @Synchronized
  fun clear() {
    pendingGrant = null
  }
}
