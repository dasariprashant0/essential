package com.prashantdasari.munshi.alarms

import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.os.Build
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.WindowManager
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import org.json.JSONObject
import java.lang.ref.WeakReference
import java.text.DateFormat
import java.util.Date

/** Full-screen ringing screen over the lock screen. Plain views so it works before the JS app starts. */
class RingActivity : Activity() {
  private lateinit var alarm: Alarm

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    alarm = intent.getStringExtra("alarm")?.let { Alarm.fromJson(JSONObject(it)) } ?: run {
      finish()
      return
    }
    current = WeakReference(this)
    showOverLockScreen()
    setContentView(buildView())
  }

  private fun showOverLockScreen() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
      setShowWhenLocked(true)
      setTurnScreenOn(true)
      getSystemService(KeyguardManager::class.java)?.requestDismissKeyguard(this, null)
    } else {
      @Suppress("DEPRECATION")
      window.addFlags(
        WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or
          WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON or
          WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD,
      )
    }
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
  }

  private fun buildView(): LinearLayout {
    val dp = { v: Int -> TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt() }
    val root = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      gravity = Gravity.CENTER
      setBackgroundColor(Color.parseColor("#16120E"))
      setPadding(dp(24), dp(48), dp(24), dp(48))
    }
    root.addView(TextView(this).apply {
      text = DateFormat.getTimeInstance(DateFormat.SHORT).format(Date(alarm.fireAtMs))
      setTextColor(Color.parseColor("#FAFAF5"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 56f)
      typeface = Typeface.MONOSPACE
      gravity = Gravity.CENTER
    })
    root.addView(TextView(this).apply {
      // Shown over the lock screen, so with app lock on it says only "Reminder".
      text = if (AlarmStore(this@RingActivity).private) getString(R.string.munshi_private_title) else alarm.title
      setTextColor(Color.parseColor("#FAFAF5"))
      setTextSize(TypedValue.COMPLEX_UNIT_SP, 24f)
      gravity = Gravity.CENTER
      setPadding(0, dp(16), 0, dp(8))
    })
    if (alarm.body.isNotEmpty() && !AlarmStore(this).private) {
      root.addView(TextView(this).apply {
        text = alarm.body
        setTextColor(Color.parseColor("#B8B2A7"))
        setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
        gravity = Gravity.CENTER
      })
    }
    val buttons = LinearLayout(this).apply {
      orientation = LinearLayout.VERTICAL
      setPadding(0, dp(48), 0, 0)
    }
    buttons.addView(button(getString(R.string.munshi_action_stop), "#E8590C", dp) { send(AlarmReceiver.ACTION_DISMISS) })
    buttons.addView(button(getString(R.string.munshi_action_snooze), "#2B2621", dp) { send(AlarmReceiver.ACTION_SNOOZE) })
    buttons.addView(button(getString(R.string.munshi_action_done), "#2B2621", dp) { send(AlarmReceiver.ACTION_DONE) })
    root.addView(buttons, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT))
    return root
  }

  private fun button(label: String, color: String, dp: (Int) -> Int, onClick: () -> Unit) = Button(this).apply {
    text = label
    setTextColor(Color.WHITE)
    setTextSize(TypedValue.COMPLEX_UNIT_SP, 20f)
    setBackgroundColor(Color.parseColor(color))
    minHeight = dp(64)
    setOnClickListener { onClick() }
    layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply {
      topMargin = dp(12)
    }
  }

  private fun send(action: String) {
    sendBroadcast(
      Intent(this, AlarmReceiver::class.java)
        .setAction(action)
        .putExtra(AlarmReceiver.EXTRA_CODE, alarm.requestCode)
        .putExtra(AlarmReceiver.EXTRA_KEY, alarm.key)
        .putExtra(AlarmReceiver.EXTRA_ALARM, alarm.toJson().toString()),
    )
    finish()
  }

  @Deprecated("Back does nothing while ringing; use Stop or Done.")
  override fun onBackPressed() {
  }

  override fun onDestroy() {
    if (current?.get() === this) current = null
    super.onDestroy()
  }

  companion object {
    private var current: WeakReference<RingActivity>? = null

    fun intent(context: Context, alarm: Alarm): Intent =
      Intent(context, RingActivity::class.java)
        .putExtra("alarm", alarm.toJson().toString())
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_USER_ACTION)

    fun finishAll() {
      current?.get()?.finish()
      current = null
    }
  }
}
