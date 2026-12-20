package net.fksec.wicktime.bridge

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import org.json.JSONArray

/**
 * Replace-all scheduler. The plan is persisted so BootReceiver can restore it,
 * and so the QS tile can mute without the JS runtime.
 */
object AlarmScheduler {
  const val ACTION_FIRE = "net.fksec.wicktime.FIRE"
  private const val KEY_PLAN = "plan"
  private const val KEY_SCHEDULED = "scheduledIds"

  private fun am(ctx: Context) = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager

  fun canExact(ctx: Context): Boolean = Build.VERSION.SDK_INT < 31 || am(ctx).canScheduleExactAlarms()

  private fun fireIntent(ctx: Context, item: PlanItem): Intent =
    Intent(ctx, AlarmReceiver::class.java)
      .setAction(ACTION_FIRE)
      .setData(Uri.parse("wicktime://plan/" + Uri.encode(item.id)))
      .putExtra("item", item.toJson().toString())

  private fun pending(ctx: Context, id: String, item: PlanItem?, flags: Int): PendingIntent? {
    val intent = if (item != null) fireIntent(ctx, item)
    else Intent(ctx, AlarmReceiver::class.java).setAction(ACTION_FIRE).setData(Uri.parse("wicktime://plan/" + Uri.encode(id)))
    return PendingIntent.getBroadcast(ctx, 0, intent, flags or PendingIntent.FLAG_IMMUTABLE)
  }

  fun schedule(ctx: Context, planJson: String): Int {
    val items = PlanItem.listFromJson(planJson)
    Prefs.set(ctx, KEY_PLAN, planJson)
    return apply(ctx, items)
  }

  /** Re-applies the stored plan (boot, time change, mute). */
  fun restore(ctx: Context): Int {
    val json = Prefs.get(ctx, KEY_PLAN) ?: return 0
    return try { apply(ctx, PlanItem.listFromJson(json)) } catch (_: Exception) { 0 }
  }

  private fun apply(ctx: Context, items: List<PlanItem>): Int {
    cancelAll(ctx)
    val now = System.currentTimeMillis()
    val muted = Prefs.mutedUntil(ctx)
    val ids = JSONArray()
    var n = 0
    for (item in items) {
      if (item.at <= now) continue
      if (item.at < muted && item.category !in Prefs.MUTE_EXEMPT) continue
      val pi = pending(ctx, item.id, item, PendingIntent.FLAG_UPDATE_CURRENT) ?: continue
      try {
        when {
          item.kind == "alarm" && canExact(ctx) ->
            am(ctx).setAlarmClock(AlarmManager.AlarmClockInfo(item.at, Notifications.launchIntent(ctx)), pi)
          canExact(ctx) -> am(ctx).setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, item.at, pi)
          else -> am(ctx).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, item.at, pi)
        }
        ids.put(item.id)
        n++
      } catch (_: SecurityException) {
        am(ctx).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, item.at, pi)
        ids.put(item.id)
        n++
      } catch (_: IllegalStateException) {
        break // 500 concurrent alarm limit – the "stale" reminder already sits near the end of the plan
      }
    }
    Prefs.set(ctx, KEY_SCHEDULED, ids.toString())
    return n
  }

  fun cancelAll(ctx: Context) {
    val json = Prefs.get(ctx, KEY_SCHEDULED) ?: return
    val arr = try { JSONArray(json) } catch (_: Exception) { JSONArray() }
    for (i in 0 until arr.length()) {
      pending(ctx, arr.getString(i), null, PendingIntent.FLAG_NO_CREATE)?.let {
        am(ctx).cancel(it)
        it.cancel()
      }
    }
    Prefs.set(ctx, KEY_SCHEDULED, "[]")
  }

  fun clearPlan(ctx: Context) {
    cancelAll(ctx)
    Prefs.set(ctx, KEY_PLAN, "[]")
  }

  /** Mutes until `untilMs`; returns the number of cancelled items. */
  fun mute(ctx: Context, untilMs: Long): Int {
    val before = Prefs.get(ctx, KEY_SCHEDULED)?.let { JSONArray(it).length() } ?: 0
    Prefs.setMutedUntil(ctx, untilMs)
    val after = restore(ctx)
    Notifications.manager(ctx).cancel(Notifications.ID_LIVE)
    return (before - after).coerceAtLeast(0)
  }
}
