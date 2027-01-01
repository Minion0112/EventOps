package com.eventops.field

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig

/**
 * Keeps voice running while the phone is locked or another app is open.
 *
 * Android would otherwise pause JavaScript timers, which LiveKit needs to stay
 * connected. Running a JavaScript task keeps them going, and the base class
 * keeps the processor awake. It runs only while in a channel, and shows the
 * floating [TalkButton] whenever another app is open.
 */
class VoiceService : HeadlessJsTaskService() {
  private var wifiLock: WifiManager.WifiLock? = null
  private var hasStarted = false
  private var talkButton: TalkButton? = null

  // The button can't be seen or let go of once the screen is off.
  private val screenOff = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      talkButton?.release()
    }
  }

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
      registerReceiver(screenOff, IntentFilter(Intent.ACTION_SCREEN_OFF))
      talkButton = TalkButton(this) { emit(EVENT_TALK, it) }
      current = this
      refreshTalkButton()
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
    if (hasStarted) {
      current = null
      unregisterReceiver(screenOff)
      talkButton?.remove()
    }
    wifiLock?.let { if (it.isHeld) it.release() }
  }

  private fun leave() {
    emit(EVENT_LEAVE, null)
    stopSelf()
  }

  private fun emit(event: String, value: Any?) {
    if (reactNativeHost.hasInstance()) {
      reactNativeHost.reactInstanceManager.currentReactContext
        ?.emitDeviceEvent(event, value)
    }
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

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      val listen = ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
      try {
        // The microphone type is for talking with the button from other apps.
        startForeground(
          NOTIFICATION_ID, notification, listen or ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
        )
      } catch (error: SecurityException) {
        Log.w("VoiceService", "Talking from other apps is unavailable", error)
        startForeground(NOTIFICATION_ID, notification, listen)
      }
    } else {
      startForeground(NOTIFICATION_ID, notification)
    }
  }

  companion object {
    private var current: VoiceService? = null
    // Both are kept for when the service starts. Use on the main thread only.
    private var talkState = TalkButton.STATE_OFF
    private var isAppOpen = false

    fun setTalkState(state: String) {
      talkState = state
      refreshTalkButton()
    }

    /** The app has its own button, so the floating one is for other apps. */
    fun setAppOpen(isOpen: Boolean) {
      isAppOpen = isOpen
      refreshTalkButton()
    }

    private fun refreshTalkButton() {
      current?.talkButton?.update(talkState, !isAppOpen)
    }

    const val EXTRA_CHANNEL = "channel"
    private const val ACTION_LEAVE = "com.eventops.field.LEAVE_VOICE"
    private const val NOTIFICATION_CHANNEL = "voice"
    private const val NOTIFICATION_ID = 4201

    // Must match lib/voiceService.ts.
    private const val TASK_NAME = "VoiceService"
    private const val EVENT_LEAVE = "voiceServiceLeave"
    private const val EVENT_TALK = "voiceServiceTalk"
  }
}
