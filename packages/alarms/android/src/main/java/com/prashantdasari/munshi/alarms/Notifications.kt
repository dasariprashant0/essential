package com.prashantdasari.munshi.alarms

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

/**
 * Channels are fixed forever once created on a phone (docs/architecture/alarms.md#notification-channels).
 * Names come from Android string resources so they follow the phone's language.
 */
object Notifications {
  const val CHANNEL_NOTIFY = "notify"
  const val CHANNEL_NAG = "nag"
  const val CHANNEL_RING = "ring"
  const val CHANNEL_SYSTEM = "system"
  private const val LEGACY_CHANNEL = "alarms"

  fun ensureChannels(context: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = context.getSystemService(NotificationManager::class.java)
    val notify = NotificationChannel(CHANNEL_NOTIFY, context.getString(R.string.munshi_channel_notify), NotificationManager.IMPORTANCE_DEFAULT)
    val nag = NotificationChannel(CHANNEL_NAG, context.getString(R.string.munshi_channel_nag), NotificationManager.IMPORTANCE_HIGH).apply {
      enableVibration(true)
    }
    val ring = NotificationChannel(CHANNEL_RING, context.getString(R.string.munshi_channel_ring), NotificationManager.IMPORTANCE_HIGH).apply {
      setSound(
        alarmSoundUri(context),
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_ALARM)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
          .build(),
      )
      enableVibration(true)
      setBypassDnd(true) // only takes effect if the user grants DND access
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    val system = NotificationChannel(CHANNEL_SYSTEM, context.getString(R.string.munshi_channel_system), NotificationManager.IMPORTANCE_LOW).apply {
      setSound(null, null)
    }
    nm.createNotificationChannels(listOf(notify, nag, ring, system))
    nm.deleteNotificationChannel(LEGACY_CHANNEL)
  }

  fun alarmSoundUri(context: Context) =
    RingtoneManager.getActualDefaultRingtoneUri(context, RingtoneManager.TYPE_ALARM)
      ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
      ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)

  fun canPost(context: Context) = NotificationManagerCompat.from(context).areNotificationsEnabled()

  /** Notify and Nag: a plain notification. Nag gets a Done action. */
  fun postReminder(context: Context, alarm: Alarm) {
    ensureChannels(context)
    if (!canPost(context)) return
    val channel = if (alarm.level == Alarm.LEVEL_NAG) CHANNEL_NAG else CHANNEL_NOTIFY
    val b = NotificationCompat.Builder(context, channel)
      .setSmallIcon(smallIcon(context))
      .setContentTitle(alarm.title)
      .setContentText(alarm.body.ifEmpty { null })
      .setCategory(NotificationCompat.CATEGORY_REMINDER)
      .setPriority(if (alarm.level == Alarm.LEVEL_NAG) NotificationCompat.PRIORITY_HIGH else NotificationCompat.PRIORITY_DEFAULT)
      .setContentIntent(Scheduler.launchAppIntent(context, alarm.requestCode))
      .setAutoCancel(true)
      .setWhen(alarm.fireAtMs)
      .setShowWhen(true)
    hideOnLockScreen(context, b, channel)
    if (alarm.level == Alarm.LEVEL_NAG) {
      b.addAction(0, context.getString(R.string.munshi_action_done), actionIntent(context, AlarmReceiver.ACTION_DONE, alarm))
    }
    notify(context, alarm.requestCode, b.build())
  }

  /** Ring: full-screen intent to the ring activity, Stop and Done actions. */
  fun buildRing(context: Context, alarm: Alarm, silent: Boolean): Notification {
    ensureChannels(context)
    val full = PendingIntent.getActivity(
      context,
      alarm.requestCode,
      RingActivity.intent(context, alarm),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    val b = NotificationCompat.Builder(context, CHANNEL_RING)
      .setSmallIcon(smallIcon(context))
      .setContentTitle(alarm.title)
      .setContentText(alarm.body.ifEmpty { null })
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setFullScreenIntent(full, true)
      .setContentIntent(full)
      .setOngoing(true)
      .setAutoCancel(false)
      .addAction(0, context.getString(R.string.munshi_action_stop), actionIntent(context, AlarmReceiver.ACTION_DISMISS, alarm))
      .addAction(0, context.getString(R.string.munshi_action_done), actionIntent(context, AlarmReceiver.ACTION_DONE, alarm))
      .addAction(0, context.getString(R.string.munshi_action_snooze), actionIntent(context, AlarmReceiver.ACTION_SNOOZE, alarm))
    hideOnLockScreen(context, b, CHANNEL_RING)
    // The ring service plays the sound itself; the notification stays quiet so it isn't heard twice.
    if (silent) b.setSilent(true)
    val n = b.build()
    if (!silent) n.flags = n.flags or Notification.FLAG_INSISTENT
    return n
  }

  /** App lock on: the lock screen gets a generic "Reminder", the title shows only once unlocked. */
  private fun hideOnLockScreen(context: Context, b: NotificationCompat.Builder, channel: String) {
    if (!AlarmStore(context).private) return
    b.setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
    b.setPublicVersion(
      NotificationCompat.Builder(context, channel)
        .setSmallIcon(smallIcon(context))
        .setContentTitle(context.getString(R.string.munshi_private_title))
        .build(),
    )
  }

  fun notify(context: Context, id: Int, n: Notification) {
    try {
      NotificationManagerCompat.from(context).notify(id, n)
    } catch (_: SecurityException) {
      // POST_NOTIFICATIONS revoked; the fire event is still recorded and Health shows the problem.
    }
  }

  fun cancel(context: Context, id: Int) = NotificationManagerCompat.from(context).cancel(id)

  fun actionIntent(context: Context, action: String, alarm: Alarm): PendingIntent {
    val intent = Intent(context, AlarmReceiver::class.java)
      .setAction(action)
      .putExtra(AlarmReceiver.EXTRA_CODE, alarm.requestCode)
      .putExtra(AlarmReceiver.EXTRA_KEY, alarm.key)
      .putExtra(AlarmReceiver.EXTRA_ALARM, alarm.toJson().toString())
    return PendingIntent.getBroadcast(
      context,
      alarm.requestCode,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }

  private fun smallIcon(context: Context): Int {
    // expo-notifications' config plugin names the monochrome glyph this; fall back to the app icon.
    val id = context.resources.getIdentifier("notification_icon", "drawable", context.packageName)
    return if (id != 0) id else context.applicationInfo.icon
  }
}
