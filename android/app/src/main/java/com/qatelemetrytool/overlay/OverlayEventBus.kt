package com.qatelemetrytool.overlay

import java.util.concurrent.CopyOnWriteArraySet

interface OverlayEventListener {
  fun onOverlayStateChanged(isRunning: Boolean)
  fun onOverlaySessionsAvailable(pendingCount: Int)
}

object OverlayEventBus {

  private val listeners = CopyOnWriteArraySet<OverlayEventListener>()

  fun addListener(listener: OverlayEventListener) {
    listeners.add(listener)
  }

  fun removeListener(listener: OverlayEventListener) {
    listeners.remove(listener)
  }

  fun notifyStateChanged(isRunning: Boolean) {
    for (listener in listeners) {
      listener.onOverlayStateChanged(isRunning)
    }
  }

  fun notifySessionsAvailable(pendingCount: Int) {
    for (listener in listeners) {
      listener.onOverlaySessionsAvailable(pendingCount)
    }
  }
}
