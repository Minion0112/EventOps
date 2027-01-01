package com.eventops.field

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import androidx.core.app.NotificationCompat
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig

/**
 * Keeps voice running while the phone is locked or another app is open.
 *
 * Android would otherwise pause JavaScript timers, which LiveKit needs to stay
 * connected. Running a JavaScript task keeps them going, and the base class
 * keeps the processor awake. It runs only while in a channel.
 */
class VoiceService : HeadlessJsTaskService() {
  private var wifiLock: WifiManager.WifiLock? = null
  private var hasStarted = false

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_LEAVE) {
      leave()
      return START_NOT_STICKY
    }

    // Started again when switching channel, which only changes the notification.
    showNotification(intent?.getStringExtra(EXTRA_CHANNEL) ?: "")
    if (!hasStarted) {
      hasStarted = true
      holdWifi()
      // A timeout of 0 means no limit.
      startTask(HeadlessJsTaskConfig(TASK_NAME, Arguments.createMap(), 0, true))
    }

    return START_NOT_STICKY
  }

  // The base class would stop the service here, but a task from an earlier
  // channel can finish just after the next one has started.
  override fun onHeadlessJsTaskFinish(taskId: Int) {}

  // Swiping the app away leaves the channel.
  override fun onTaskRemoved(rootIntent: Intent?) {
    leave()
  }

  override fun onDestroy() {
    super.onDestroy()
    wifiLock?.let { if (it.isHeld) it.release() }
  }

  private fun leave() {
    if (reactNativeHost.hasInstance()) {
      reactNativeHost.reactInstanceManager.currentReactContext
        ?.emitDeviceEvent(EVENT_LEAVE, null)
    }
    stopSelf()
  }

  private fun holdWifi() {
    val wifi = applicationContext.getSystemService(Context.WIFI_SERVICE) as WifiManager
    @Suppress("DEPRECATION")
    wifiLock = wifi.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "EventOps:voice")
      .apply {
        setReferenceCounted(false)
        acquire()
      }
  }

  private fun showNotification(channelName: String) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      getSystemService(NotificationManager::class.java).createNotificationChannel(
        NotificationChannel(NOTIFICATION_CHANNEL, "Voice is on", NotificationManager.IMPORTANCE_LOW)
      )
    }

    val immutable = PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    val open = packageManager.getLaunchIntentForPackage(packageName)
      ?.let { PendingIntent.getActivity(this, 0, it, immutable) }
    val leave = PendingIntent.getService(
      this, 0, Intent(this, VoiceService::class.java).setAction(ACTION_LEAVE), immutable
    )

    val notification = NotificationCompat.Builder(this, NOTIFICATION_CHANNEL)
      .setSmallIcon(R.drawable.ic_voice)
      .setContentTitle("Voice is on")
      .setContentText("Listening to $channelName")
      .setContentIntent(open)
      .addAction(0, "Leave", leave)
      .setOngoing(true)
      .setCategory(NotificationCompat.CATEGORY_SERVICE)
      .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
      .build()

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      // The microphone is only used with the app open, so this covers listening.
      startForeground(
        NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
      )
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }
  }

  companion object {
    const val EXTRA_CHANNEL = "channel"
    private const val ACTION_LEAVE = "com.eventops.field.LEAVE_VOICE"
    private const val NOTIFICATION_CHANNEL = "voice"
    private const val NOTIFICATION_ID = 4201

    // Must match lib/voiceService.ts.
    private const val TASK_NAME = "VoiceService"
    private const val EVENT_LEAVE = "voiceServiceLeave"
  }
}
