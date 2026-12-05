package com.prashantdasari.munshi.alarms

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build

/** Books one-shot alarms with AlarmManager (docs/architecture/alarms.md#delivery-per-alert-level). */
object Scheduler {
  const val MODE_ALARM_CLOCK = "alarmClock"
  const val MODE_EXACT = "exact"
  const val MODE_INEXACT = "inexact"

  fun canScheduleExact(context: Context): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
    return context.getSystemService(AlarmManager::class.java).canScheduleExactAlarms()
  }

  /** Returns how it was booked; "inexact" means the exact-alarm permission is missing and Health should say so. */
  fun schedule(context: Context, alarm: Alarm): String {
    val am = context.getSystemService(AlarmManager::class.java)
    val pi = fireIntent(context, alarm.requestCode)
    if (!canScheduleExact(context)) {
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, alarm.fireAtMs, pi)
      return MODE_INEXACT
    }
    return try {
      if (alarm.isRing) {
        am.setAlarmClock(AlarmManager.AlarmClockInfo(alarm.fireAtMs, launchAppIntent(context)), pi)
        MODE_ALARM_CLOCK
      } else {
        am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, alarm.fireAtMs, pi)
        MODE_EXACT
      }
    } catch (e: SecurityException) {
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, alarm.fireAtMs, pi)
      MODE_INEXACT
    }
  }

  fun cancel(context: Context, requestCode: Int) {
    val pi = fireIntent(context, requestCode)
    context.getSystemService(AlarmManager::class.java).cancel(pi)
    pi.cancel()
  }

  /** Whether the OS still holds the alarm. False after a force stop, which clears every pending intent. */
  fun isBooked(context: Context, requestCode: Int): Boolean =
    PendingIntent.getBroadcast(
      context,
      requestCode,
      fireIntentRaw(context, requestCode),
      PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE,
    ) != null

  private fun fireIntentRaw(context: Context, requestCode: Int): Intent =
    Intent(context, AlarmReceiver::class.java)
      .setAction(AlarmReceiver.ACTION_FIRE)
      .putExtra(AlarmReceiver.EXTRA_CODE, requestCode)

  private fun fireIntent(context: Context, requestCode: Int): PendingIntent {
    val intent = Intent(context, AlarmReceiver::class.java)
      .setAction(AlarmReceiver.ACTION_FIRE)
      .putExtra(AlarmReceiver.EXTRA_CODE, requestCode)
    return PendingIntent.getBroadcast(
      context,
      requestCode,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }

  fun launchAppIntent(context: Context, requestCode: Int = 0): PendingIntent {
    val intent = context.packageManager.getLaunchIntentForPackage(context.packageName)
      ?: Intent().setPackage(context.packageName)
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    return PendingIntent.getActivity(
      context,
      requestCode,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }
}
