package com.prashantdasari.munshi.alarms

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.content.ContextCompat
import org.json.JSONObject

/** Fires booked alarms and handles the Stop and Done buttons. */
class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val code = intent.getIntExtra(EXTRA_CODE, Int.MIN_VALUE)
    if (code == Int.MIN_VALUE) return
    val store = AlarmStore(context)
    val now = System.currentTimeMillis()
    when (intent.action) {
      ACTION_FIRE -> {
        val alarm = store.get(code) ?: return
        store.remove(code)
        val event = store.addEvent(alarm.key, "fired", now)
        if (alarm.isRing) startRing(context, alarm) else Notifications.postReminder(context, alarm)
        MunshiAlarmsModule.emit(event)
      }
      ACTION_DONE, ACTION_DISMISS -> {
        // A snoozed ring reports against the alert it came from, so Mark done still answers it.
        val key = intent.getStringExtra(EXTRA_KEY)?.removePrefix(SNOOZE_PREFIX) ?: return
        RingService.stop(context, code)
        Notifications.cancel(context, code)
        val event = store.addEvent(key, if (intent.action == ACTION_DONE) "done" else "dismissed", now)
        MunshiAlarmsModule.emit(event)
      }
      ACTION_SNOOZE -> {
        val alarm = intent.getStringExtra(EXTRA_ALARM)?.let { Alarm.fromJson(JSONObject(it)) } ?: return
        RingService.stop(context, code)
        Notifications.cancel(context, code)
        snooze(context, store, alarm, now)
      }
    }
  }

  private fun startRing(context: Context, alarm: Alarm) {
    try {
      ContextCompat.startForegroundService(context, RingService.intent(context, alarm))
    } catch (e: Exception) {
      // Foreground service start refused (some OEMs): fall back to an insistent alarm-channel notification.
      Notifications.notify(context, alarm.requestCode, Notifications.buildRing(context, alarm, silent = false))
    }
  }

  companion object {
    const val ACTION_SNOOZE = "com.prashantdasari.munshi.alarms.SNOOZE"
    const val EXTRA_ALARM = "alarm"
    const val SNOOZE_MINUTES = 10
    /** Snoozes use the test prefix so the planner never cancels them as unknown. */
    const val SNOOZE_PREFIX = "${Alarm.TEST_PREFIX}snooze:"

    fun snooze(context: Context, store: AlarmStore, alarm: Alarm, now: Long) {
      val again = alarm.copy(
        key = if (alarm.key.startsWith(SNOOZE_PREFIX)) alarm.key else SNOOZE_PREFIX + alarm.key,
        // One snooze per alarm. Planner codes are never negative, so these can't collide with them.
        requestCode = if (alarm.requestCode < 0) alarm.requestCode else -1 - alarm.requestCode,
        fireAt = "",
        fireAtMs = now + SNOOZE_MINUTES * 60_000L,
        level = Alarm.LEVEL_RING,
      )
      store.put(again)
      Scheduler.schedule(context, again)
    }

    const val ACTION_FIRE = "com.prashantdasari.munshi.alarms.FIRE"
    const val ACTION_DONE = "com.prashantdasari.munshi.alarms.DONE"
    const val ACTION_DISMISS = "com.prashantdasari.munshi.alarms.DISMISS"
    const val EXTRA_CODE = "requestCode"
    const val EXTRA_KEY = "key"
  }
}
