package com.eventops.field

import android.content.Intent
import android.net.Uri
import android.provider.Settings
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.uimanager.ViewManager

/** Lets JavaScript start and stop [VoiceService]. */
class VoiceServiceModule(private val context: ReactApplicationContext) :
  ReactContextBaseJavaModule(context) {

  override fun getName() = "VoiceService"

  /** Android refuses this unless the app is open. */
  @ReactMethod
  fun start(channelName: String, promise: Promise) {
    try {
      context.startService(intent().putExtra(VoiceService.EXTRA_CHANNEL, channelName))
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("VOICE_SERVICE", error)
    }
  }

  @ReactMethod
  fun stop() {
    context.stopService(intent())
  }

  /** Show the floating button as "off", "ready" or "live". */
  @ReactMethod
  fun setTalkState(state: String) {
    UiThreadUtil.runOnUiThread { VoiceService.setTalkState(state) }
  }

  /** Whether the user lets this app display over other apps. */
  @ReactMethod
  fun canShowTalkButton(promise: Promise) {
    promise.resolve(Settings.canDrawOverlays(context))
  }

  /** Open the phone's settings page for it. */
  @ReactMethod
  fun openTalkButtonSettings(promise: Promise) {
    try {
      context.startActivity(
        Intent(
          Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:${context.packageName}")
        ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      )
      promise.resolve(null)
    } catch (error: Exception) {
      promise.reject("TALK_BUTTON", error)
    }
  }

  private fun intent() = Intent(context, VoiceService::class.java)
}

class VoiceServicePackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
    listOf(VoiceServiceModule(context))

  override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> =
    emptyList()
}
