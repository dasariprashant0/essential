package com.prashantdasari.munshi.alarms

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** JS surface of @munshi/alarms. Spec: docs/architecture/alarms.md. Screens never call this directly. */
class MunshiAlarmsModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("MunshiAlarms")

    Events(EVENT)

    OnCreate {
      instance = this@MunshiAlarmsModule
      Notifications.ensureChannels(context)
    }

    OnDestroy {
      if (instance === this@MunshiAlarmsModule) instance = null
    }

    AsyncFunction("book") { alarm: Map<String, Any?> ->
      val a = Alarm.fromMap(alarm)
      val store = AlarmStore(context)
      store.put(a)
      Scheduler.schedule(context, a)
    }

    AsyncFunction("cancel") { requestCode: Int ->
      Scheduler.cancel(context, requestCode)
      AlarmStore(context).remove(requestCode)
      Notifications.cancel(context, requestCode)
    }

    AsyncFunction("list") {
      AlarmStore(context).all().filter { !it.isTest }.map { it.toMap() }
    }

    AsyncFunction("consumeFireEvents") {
      AlarmStore(context).drainEvents()
    }

    AsyncFunction("ensureChannels") {
      Notifications.ensureChannels(context)
    }

    /** Books a Ring `seconds` from now that the planner never sees (onboarding and Health). */
    AsyncFunction("testRing") { seconds: Int, title: String, body: String ->
      val at = System.currentTimeMillis() + seconds * 1000L
      val a = Alarm(
        key = "${Alarm.TEST_PREFIX}$at",
        requestCode = TEST_REQUEST_CODE,
        fireAt = "",
        fireAtMs = at,
        level = Alarm.LEVEL_RING,
        title = title,
        body = body,
        itemId = "",
      )
      AlarmStore(context).put(a)
      Scheduler.schedule(context, a)
    }

    AsyncFunction("stopRinging") {
      RingService.stop(context)
    }

    AsyncFunction("permissions") {
      permissions(context)
    }

    AsyncFunction("oemProfile") {
      Oem.profile()
    }

    AsyncFunction("openSettings") { kind: String ->
      openSettings(kind)
    }
  }

  private fun permissions(ctx: Context): Map<String, Any> {
    val nm = ctx.getSystemService(NotificationManager::class.java)
    val pm = ctx.getSystemService(PowerManager::class.java)
    return mapOf(
      "notifications" to Notifications.canPost(ctx),
      "exactAlarm" to Scheduler.canScheduleExact(ctx),
      "fullScreenIntent" to (Build.VERSION.SDK_INT < 34 || nm.canUseFullScreenIntent()),
      "batteryUnrestricted" to pm.isIgnoringBatteryOptimizations(ctx.packageName),
      "dndAccess" to nm.isNotificationPolicyAccessGranted,
      "ringChannelEnabled" to channelEnabled(nm, Notifications.CHANNEL_RING),
      "notifyChannelEnabled" to channelEnabled(nm, Notifications.CHANNEL_NOTIFY),
      "nagChannelEnabled" to channelEnabled(nm, Notifications.CHANNEL_NAG),
    )
  }

  private fun channelEnabled(nm: NotificationManager, id: String): Boolean {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true
    val c = nm.getNotificationChannel(id) ?: return true
    return c.importance != NotificationManager.IMPORTANCE_NONE
  }

  /** Returns false when no screen for `kind` exists on this phone (then the app details screen opened). */
  private fun openSettings(kind: String): Boolean {
    val ctx = context
    val pkg = ctx.packageName
    val pkgUri = Uri.parse("package:$pkg")
    val appDetails = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkgUri)
    val candidates: List<Intent> = when (kind) {
      "notifications" -> listOf(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, pkg))
      "ringChannel" -> listOf(
        Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
          .putExtra(Settings.EXTRA_APP_PACKAGE, pkg)
          .putExtra(Settings.EXTRA_CHANNEL_ID, Notifications.CHANNEL_RING),
      )
      "exactAlarm" -> if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        listOf(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, pkgUri))
      } else emptyList()
      "fullScreenIntent" -> if (Build.VERSION.SDK_INT >= 34) {
        listOf(Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, pkgUri))
      } else emptyList()
      // Play restricts ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS; the list screen is allowed.
      "battery" -> listOf(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
      "dnd" -> listOf(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS))
      "autostart" -> Oem.autostartIntents()
      "app" -> listOf(Intent(appDetails))
      else -> emptyList()
    }
    val target = Oem.firstResolvable(ctx, candidates)
    val intent = (target ?: appDetails).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    val activity = appContext.currentActivity
    try {
      if (activity != null) activity.startActivity(intent) else ctx.startActivity(intent)
    } catch (_: Exception) {
      ctx.startActivity(appDetails.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      return false
    }
    return target != null
  }

  companion object {
    const val EVENT = "onAlarmEvent"
    private const val TEST_REQUEST_CODE = 2_000_000_000

    @Volatile
    private var instance: MunshiAlarmsModule? = null

    /** Tells a running JS app about a fire, Stop or Done. Events are also stored, so nothing is lost if JS isn't up. */
    fun emit(event: Map<String, Any>) {
      try {
        instance?.sendEvent(EVENT, event)
      } catch (_: Exception) {
      }
    }
  }
}
