package com.prashantdasari.munshi.alarms

import android.annotation.SuppressLint
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build

/** Detects the OEM skin so JS can show the right battery and autostart steps (the JSON files in packages/alarms/oem). */
object Oem {
  fun profile(): Map<String, Any> {
    val manufacturer = Build.MANUFACTURER.lowercase()
    val (os, version) = when {
      prop("ro.mi.os.version.name").isNotEmpty() -> "hyperos" to prop("ro.mi.os.version.name")
      prop("ro.miui.ui.version.name").isNotEmpty() -> "miui" to prop("ro.miui.ui.version.name")
      prop("ro.vivo.os.name").isNotEmpty() -> prop("ro.vivo.os.name").lowercase().replace(" ", "") to prop("ro.vivo.os.version")
      prop("ro.build.version.oplusrom").isNotEmpty() -> "coloros" to prop("ro.build.version.oplusrom")
      manufacturer == "samsung" -> "oneui" to prop("ro.build.version.oneui")
      else -> "android" to Build.VERSION.RELEASE
    }
    return mapOf(
      "manufacturer" to manufacturer,
      "brand" to Build.BRAND.lowercase(),
      "model" to Build.MODEL,
      "os" to os,
      "osVersion" to version,
      "sdk" to Build.VERSION.SDK_INT,
    )
  }

  /** OEM autostart or background-start screens. Component names change across skin versions, so try each. */
  fun autostartIntents(): List<Intent> = listOf(
    ComponentName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"),
    ComponentName("com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"),
    ComponentName("com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.BgStartUpManager"),
    ComponentName("com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.AddWhiteListActivity"),
    ComponentName("com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"),
    ComponentName("com.coloros.safecenter", "com.coloros.safecenter.startupapp.StartupAppListActivity"),
    ComponentName("com.oplus.safecenter", "com.oplus.safecenter.permission.startup.StartupAppListActivity"),
    ComponentName("com.samsung.android.lool", "com.samsung.android.sm.battery.ui.BatteryActivity"),
  ).map { Intent().setComponent(it) }

  fun firstResolvable(context: Context, intents: List<Intent>): Intent? =
    intents.firstOrNull { it.resolveActivity(context.packageManager) != null }

  @SuppressLint("PrivateApi")
  private fun prop(name: String): String = try {
    val c = Class.forName("android.os.SystemProperties")
    (c.getMethod("get", String::class.java).invoke(null, name) as? String).orEmpty()
  } catch (_: Exception) {
    ""
  }
}
