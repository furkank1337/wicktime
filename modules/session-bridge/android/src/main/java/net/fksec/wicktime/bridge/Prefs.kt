package net.fksec.wicktime.bridge

import android.content.Context
import android.content.SharedPreferences
import org.json.JSONArray
import org.json.JSONObject

/** Shared storage for JS, the widget, receivers and the QS tile (single process). */
object Prefs {
  private const val FILE = "seans_shared"
  val MUTE_EXEMPT = setOf("brief", "stale", "test")

  fun sp(ctx: Context): SharedPreferences = ctx.applicationContext.getSharedPreferences(FILE, Context.MODE_PRIVATE)

  fun get(ctx: Context, key: String): String? = sp(ctx).getString(key, null)

  fun set(ctx: Context, key: String, value: String?) {
    sp(ctx).edit().apply { if (value == null) remove(key) else putString(key, value) }.apply()
  }

  fun mutedUntil(ctx: Context): Long = sp(ctx).getLong("mutedUntil", 0L)

  fun setMutedUntil(ctx: Context, ms: Long) {
    sp(ctx).edit().putLong("mutedUntil", ms).apply()
  }
}

data class PlanItem(
  val id: String,
  val at: Long,
  val kind: String,
  val category: String,
  val title: String,
  val body: String,
  val sound: String,
  val target: Long,
) {
  fun toJson(): JSONObject = JSONObject()
    .put("id", id).put("at", at).put("kind", kind).put("category", category)
    .put("title", title).put("body", body).put("sound", sound).put("target", target)

  companion object {
    fun fromJson(o: JSONObject) = PlanItem(
      id = o.getString("id"),
      at = o.getDouble("at").toLong(),
      kind = o.optString("kind", "notify"),
      category = o.optString("category", ""),
      title = o.optString("title", ""),
      body = o.optString("body", ""),
      sound = o.optString("sound", "default"),
      target = if (o.has("target") && !o.isNull("target")) o.getDouble("target").toLong() else o.getDouble("at").toLong(),
    )

    fun listFromJson(json: String): List<PlanItem> {
      val arr = JSONArray(json)
      return (0 until arr.length()).map { fromJson(arr.getJSONObject(it)) }
    }
  }
}
