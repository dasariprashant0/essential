package com.prashantdasari.munshi.alarms

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject

/**
 * Booked alarms and fire events, in device-protected storage so the boot receiver can re-book them before
 * the first unlock (docs/architecture/alarms.md, reliability item 3).
 */
class AlarmStore(context: Context) {
  private val prefs: SharedPreferences = context.createDeviceProtectedStorageContext()
    .getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  @Synchronized
  fun all(): List<Alarm> {
    val o = JSONObject(prefs.getString(KEY_BOOKED, "{}") ?: "{}")
    return o.keys().asSequence().map { Alarm.fromJson(o.getJSONObject(it)) }.toList()
  }

  @Synchronized
  fun get(requestCode: Int): Alarm? {
    val o = JSONObject(prefs.getString(KEY_BOOKED, "{}") ?: "{}")
    return o.optJSONObject(requestCode.toString())?.let(Alarm::fromJson)
  }

  @Synchronized
  fun put(alarm: Alarm) {
    val o = JSONObject(prefs.getString(KEY_BOOKED, "{}") ?: "{}")
    o.put(alarm.requestCode.toString(), alarm.toJson())
    prefs.edit().putString(KEY_BOOKED, o.toString()).commit()
  }

  @Synchronized
  fun remove(requestCode: Int) {
    val o = JSONObject(prefs.getString(KEY_BOOKED, "{}") ?: "{}")
    o.remove(requestCode.toString())
    prefs.edit().putString(KEY_BOOKED, o.toString()).commit()
  }

  /** Records something JS must learn about: fired, done, dismissed, timeout, missed. */
  @Synchronized
  fun addEvent(key: String, action: String, at: Long, firedAt: Long = at): Map<String, Any> {
    val events = JSONArray(prefs.getString(KEY_EVENTS, "[]") ?: "[]")
    val e = JSONObject().put("key", key).put("action", action).put("at", at).put("firedAt", firedAt)
    events.put(e)
    // Bounded so a phone that never opens the app can't grow this forever.
    val trimmed = if (events.length() > MAX_EVENTS) {
      JSONArray().also { t -> for (i in events.length() - MAX_EVENTS until events.length()) t.put(events.get(i)) }
    } else events
    prefs.edit().putString(KEY_EVENTS, trimmed.toString()).commit()
    return eventToMap(e)
  }

  @Synchronized
  fun drainEvents(): List<Map<String, Any>> {
    val events = JSONArray(prefs.getString(KEY_EVENTS, "[]") ?: "[]")
    prefs.edit().putString(KEY_EVENTS, "[]").commit()
    return (0 until events.length()).map { eventToMap(events.getJSONObject(it)) }
  }

  private fun eventToMap(e: JSONObject): Map<String, Any> = mapOf(
    "key" to e.getString("key"),
    "action" to e.getString("action"),
    "at" to e.getLong("at").toDouble(),
    "firedAt" to e.getLong("firedAt").toDouble(),
  )

  /** With app lock on, the lock screen shows "Reminder" instead of the item's title. */
  var private: Boolean
    get() = prefs.getBoolean(KEY_PRIVATE, false)
    set(value) {
      prefs.edit().putBoolean(KEY_PRIVATE, value).commit()
    }

  companion object {
    private const val KEY_PRIVATE = "private"
    private const val PREFS = "munshi_alarms"
    private const val KEY_BOOKED = "booked"
    private const val KEY_EVENTS = "events"
    private const val MAX_EVENTS = 500
  }
}
