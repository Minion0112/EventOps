package com.eventops.field

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.provider.Settings
import android.util.Log
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.ViewConfiguration
import android.view.WindowManager
import android.widget.ImageView
import kotlin.math.abs

/**
 * Push-to-talk button that floats over other apps. Hold it to talk, or drag it
 * to move it. Use on the main thread only.
 */
class TalkButton(private val context: Context, private val onTalk: (Boolean) -> Unit) {
  private val windows = context.getSystemService(Context.WINDOW_SERVICE) as WindowManager
  private val saved = context.getSharedPreferences("talk_button", Context.MODE_PRIVATE)
  private val density = context.resources.displayMetrics.density
  private val size = (68 * density).toInt()

  private val background = GradientDrawable().apply { shape = GradientDrawable.OVAL }
  private val view = ImageView(context).apply {
    setImageResource(R.drawable.ic_mic)
    val inset = size / 4
    setPadding(inset, inset, inset, inset)
    background = this@TalkButton.background
    elevation = 6 * density
  }

  @Suppress("DEPRECATION")
  private val place = WindowManager.LayoutParams(
    size, size,
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
      WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
    else WindowManager.LayoutParams.TYPE_PHONE,
    WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
    PixelFormat.TRANSLUCENT
  ).apply {
    gravity = Gravity.TOP or Gravity.START
    val screen = context.resources.displayMetrics
    x = saved.getInt("x", screen.widthPixels - size - (12 * density).toInt())
    y = saved.getInt("y", screen.heightPixels / 2)
  }

  private var isShown = false
  private var isHeld = false
  private var state = STATE_OFF

  init {
    listenForTouch()
  }

  /**
   * Shows the button if [isWanted] and the user allows it, in the colour for
   * [next]. Otherwise hides it.
   */
  fun update(next: String, isWanted: Boolean) {
    if (next == STATE_LIVE && state != STATE_LIVE && isHeld) {
      // Felt without looking: start speaking now.
      view.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS)
    }
    state = next
    // Such as when the connection drops. Hold it again to talk.
    if (state == STATE_OFF) release()
    paint()

    if (!isWanted) remove()
    else if (!isShown && Settings.canDrawOverlays(context)) {
      try {
        keepOnScreen()
        windows.addView(view, place)
        isShown = true
      } catch (error: RuntimeException) {
        Log.w("TalkButton", "Could not show the button", error)
      }
    }
  }

  fun release() {
    view.removeCallbacks(startTalking)
    if (!isHeld) return
    isHeld = false
    paint()
    onTalk(false)
  }

  fun remove() {
    release()
    if (!isShown) return
    isShown = false
    try {
      windows.removeView(view)
    } catch (error: RuntimeException) {
      Log.w("TalkButton", "The button was already gone", error)
    }
  }

  private val startTalking = Runnable {
    if (state == STATE_OFF) return@Runnable
    isHeld = true
    paint()
    onTalk(true)
  }

  @SuppressLint("ClickableViewAccessibility")
  private fun listenForTouch() {
    val slop = ViewConfiguration.get(context).scaledTouchSlop
    var fingerX = 0f
    var fingerY = 0f
    var startX = 0
    var startY = 0
    var isMoving = false

    view.setOnTouchListener { _, event ->
      when (event.actionMasked) {
        MotionEvent.ACTION_DOWN -> {
          fingerX = event.rawX
          fingerY = event.rawY
          startX = place.x
          startY = place.y
          isMoving = false
          // Long enough to tell a quick drag from a hold.
          view.postDelayed(startTalking, 120)
        }
        MotionEvent.ACTION_MOVE -> {
          val x = event.rawX - fingerX
          val y = event.rawY - fingerY
          // While talking it takes a longer drag, as a thumb drifts. Moving it
          // then doesn't cut you off.
          val distance = if (isHeld) 4 * slop else slop
          if (!isMoving && (abs(x) > distance || abs(y) > distance)) {
            isMoving = true
            if (!isHeld) view.removeCallbacks(startTalking)
          }
          if (isMoving && isShown) {
            place.x = startX + x.toInt()
            place.y = startY + y.toInt()
            keepOnScreen()
            windows.updateViewLayout(view, place)
          }
        }
        MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
          release()
          if (isMoving) saved.edit().putInt("x", place.x).putInt("y", place.y).apply()
        }
      }
      true
    }
  }

  private fun keepOnScreen() {
    val screen = context.resources.displayMetrics
    place.x = place.x.coerceIn(0, maxOf(0, screen.widthPixels - size))
    place.y = place.y.coerceIn(0, maxOf(0, screen.heightPixels - size))
  }

  private fun paint() {
    val (fill, label) = when {
      state == STATE_LIVE -> "#F43F5E" to "Talking. Release to stop."
      isHeld -> "#F59E0B" to "Opening the microphone"
      state == STATE_READY -> "#0E7490" to "Hold to talk"
      else -> "#475569" to "Push to talk is unavailable"
    }
    background.setColor(Color.parseColor(fill))
    background.setStroke((2 * density).toInt(), Color.WHITE)
    view.alpha = if (state == STATE_OFF) 0.6f else 1f
    view.contentDescription = label
  }

  companion object {
    // Must match lib/voiceService.ts.
    const val STATE_OFF = "off"
    private const val STATE_READY = "ready"
    private const val STATE_LIVE = "live"
  }
}
