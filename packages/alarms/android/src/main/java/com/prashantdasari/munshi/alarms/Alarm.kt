package com.prashantdasari.munshi.alarms

import org.json.JSONObject

/** One booked alarm. `fireAt` is kept exactly as JS sent it so the planner's diff sees no change. */
data class Alarm(
  val key: String,
  val requestCode: Int,
  val fireAt: String,
  val fireAtMs: Long,
  val level: String,
  val title: String,
  val body: String,
  val itemId: String,
) {
  val isRing get() = level == LEVEL_RING
  val isTest get() = key.startsWith(TEST_PREFIX)

  fun toJson(): JSONObject = JSONObject()
    .put("key", key)
    .put("requestCode", requestCode)
    .put("fireAt", fireAt)
    .put("fireAtMs", fireAtMs)
    .put("level", level)
    .put("title", title)
    .put("body", body)
    .put("itemId", itemId)

  fun toMap(): Map<String, Any> = mapOf(
    "key" to key,
    "requestCode" to requestCode,
    "fireAt" to fireAt,
    "fireAtMs" to fireAtMs.toDouble(),
    "level" to level,
    "title" to title,
    "body" to body,
    "itemId" to itemId,
  )

  companion object {
    const val LEVEL_NOTIFY = "notify"
    const val LEVEL_NAG = "nag"
    const val LEVEL_RING = "ring"
    const val TEST_PREFIX = "test:"

    fun fromJson(o: JSONObject) = Alarm(
      key = o.getString("key"),
      requestCode = o.getInt("requestCode"),
      fireAt = o.getString("fireAt"),
      fireAtMs = o.getLong("fireAtMs"),
      level = o.getString("level"),
      title = o.optString("title"),
      body = o.optString("body"),
      itemId = o.optString("itemId"),
    )

    fun fromMap(m: Map<String, Any?>): Alarm {
      val level = m["level"] as? String ?: throw IllegalArgumentException("level is required")
      require(level == LEVEL_NOTIFY || level == LEVEL_NAG || level == LEVEL_RING) { "unknown level $level" }
      return Alarm(
        key = m["key"] as? String ?: throw IllegalArgumentException("key is required"),
        requestCode = (m["requestCode"] as? Number)?.toInt() ?: throw IllegalArgumentException("requestCode is required"),
        fireAt = m["fireAt"] as? String ?: throw IllegalArgumentException("fireAt is required"),
        fireAtMs = (m["fireAtMs"] as? Number)?.toLong() ?: throw IllegalArgumentException("fireAtMs is required"),
        level = level,
        title = m["title"] as? String ?: "",
        body = m["body"] as? String ?: "",
        itemId = m["itemId"] as? String ?: "",
      )
    }
  }
}
