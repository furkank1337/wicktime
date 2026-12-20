package net.fksec.wicktime.bridge

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.os.Bundle
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import java.util.Calendar
import java.util.TimeZone

/** Parsed widget snapshot (see src/engine/snapshot.ts). Times are epoch ms here. */
class Snapshot(json: JSONObject) {
  class Win(val id: String, val kind: Char, val label: String, val short: String, val color: Int, val s: Long, val e: Long, val hol: Boolean)
  class News(val t: Long, val label: String, val ccy: String, val high: Boolean)
  class Span(val s: Long, val e: Long)

  val validUntil = json.optLong("validUntil") * 1000
  val displayZone: String = json.optString("displayZone", "device")
  val use24h = json.optBoolean("use24h", true)
  val mutedUntil = json.optLong("mutedUntil") * 1000
  val windows: List<Win>
  val news: List<News>
  val closed: List<Span>
  val holidays: List<Span>
  /** Theme colors chosen in the app (dark defaults if an older app version wrote the snapshot). */
  val bg: Int
  val text: Int
  val sub: Int
  val accent: Int
  val rail: Int
  val nowColor: Int
  /** Localized widget strings written by the app; null → L10n fallback. */
  private val str: JSONObject?

  fun s(ctx: Context, key: String): String = str?.optString(key)?.takeIf { it.isNotEmpty() } ?: L10n.t(ctx, key)

  init {
    val th = json.optJSONObject("theme")
    fun col(k: String, d: String) = parseColor(th?.optString(k)?.takeIf { it.isNotEmpty() } ?: d)
    bg = col("bg", "#0B1220")
    text = col("text", "#F8FAFC")
    sub = col("sub", "#94A3B8")
    accent = col("accent", "#34D399")
    rail = col("rail", "#1F2937")
    nowColor = col("now", "#FFFFFF")
    str = json.optJSONObject("str")

    val w = json.optJSONArray("windows")
    windows = (0 until (w?.length() ?: 0)).map {
      val o = w!!.getJSONObject(it)
      Win(o.getString("id"), o.getString("k")[0], o.getString("label"), o.getString("short"), parseColor(o.getString("color")), o.getLong("s") * 1000, o.getLong("e") * 1000, o.optInt("hol") == 1)
    }
    val n = json.optJSONArray("news")
    news = (0 until (n?.length() ?: 0)).map {
      val o = n!!.getJSONObject(it)
      News(o.getLong("t") * 1000, o.getString("label"), o.getString("ccy"), o.optString("imp") == "h")
    }
    val c = json.optJSONArray("closed")
    closed = (0 until (c?.length() ?: 0)).map { val o = c!!.getJSONObject(it); Span(o.getLong("s") * 1000, o.getLong("e") * 1000) }
    val h = json.optJSONArray("holidays")
    holidays = (0 until (h?.length() ?: 0)).map { val o = h!!.getJSONObject(it); Span(o.getLong("s") * 1000, o.getLong("e") * 1000) }
  }

  fun tz(): TimeZone = if (displayZone == "device") TimeZone.getDefault() else TimeZone.getTimeZone(displayZone)

  fun dayBounds(now: Long): Pair<Long, Long> {
    val c = Calendar.getInstance(tz()).apply {
      timeInMillis = now
      set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
    }
    val start = c.timeInMillis
    c.add(Calendar.DAY_OF_MONTH, 1)
    return start to c.timeInMillis
  }

  fun fmt(t: Long): String {
    val c = Calendar.getInstance(tz()).apply { timeInMillis = t }
    val h = c.get(Calendar.HOUR_OF_DAY)
    val m = c.get(Calendar.MINUTE)
    return if (use24h) String.format("%02d:%02d", h, m)
    else String.format("%d:%02d %s", if (h % 12 == 0) 12 else h % 12, m, if (h < 12) "AM" else "PM")
  }

  companion object {
    fun parseColor(s: String): Int = try { Color.parseColor(s) } catch (_: Exception) { Color.GRAY }
    fun load(ctx: Context): Snapshot? = Prefs.get(ctx, "snapshot")?.let { try { Snapshot(JSONObject(it)) } catch (_: Exception) { null } }
  }
}

class SessionWidget : AppWidgetProvider() {
  override fun onUpdate(ctx: Context, mgr: AppWidgetManager, ids: IntArray) {
    for (id in ids) render(ctx, mgr, id)
    scheduleNext(ctx)
  }

  override fun onAppWidgetOptionsChanged(ctx: Context, mgr: AppWidgetManager, id: Int, options: Bundle) {
    render(ctx, mgr, id)
  }

  companion object {
    fun updateAll(ctx: Context) {
      val mgr = AppWidgetManager.getInstance(ctx)
      val ids = mgr.getAppWidgetIds(ComponentName(ctx, SessionWidget::class.java))
      if (ids.isEmpty()) return
      for (id in ids) render(ctx, mgr, id)
      scheduleNext(ctx)
    }

    private fun render(ctx: Context, mgr: AppWidgetManager, id: Int) {
      val v = RemoteViews(ctx.packageName, R.layout.seans_widget)
      v.setOnClickPendingIntent(R.id.seans_root, Notifications.launchIntent(ctx))
      val snap = Snapshot.load(ctx)
      val now = System.currentTimeMillis()
      paint(v, snap)
      if (snap == null || snap.validUntil < now) {
        v.setTextViewText(R.id.seans_title, snap?.s(ctx, "title") ?: L10n.t(ctx, "title"))
        v.setTextViewText(R.id.seans_subtitle, snap?.s(ctx, "openApp") ?: L10n.t(ctx, "openApp"))
        v.setViewVisibility(R.id.seans_countdown, View.GONE)
        v.setViewVisibility(R.id.seans_bar, View.GONE)
        mgr.updateAppWidget(id, v)
        return
      }
      val st = state(ctx, snap, now)
      v.setTextViewText(R.id.seans_title, st.title)
      v.setTextViewText(R.id.seans_subtitle, st.subtitle + if (snap.mutedUntil > now) "  •  ${snap.s(ctx, "muted")}" else "")
      if (st.target != null) {
        v.setViewVisibility(R.id.seans_countdown, View.VISIBLE)
        v.setChronometer(R.id.seans_countdown, Notifications.elapsedBase(st.target), null, true)
        v.setChronometerCountDown(R.id.seans_countdown, true)
      } else {
        v.setViewVisibility(R.id.seans_countdown, View.GONE)
      }
      val opts = mgr.getAppWidgetOptions(id)
      val d = ctx.resources.displayMetrics.density
      val wDp = opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 250).coerceAtLeast(110)
      val hDp = opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 110).coerceAtLeast(40)
      val barHdp = hDp - 62
      if (barHdp >= 18) {
        v.setViewVisibility(R.id.seans_bar, View.VISIBLE)
        v.setImageViewBitmap(R.id.seans_bar, drawBar(snap, now, ((wDp - 28) * d).toInt(), (barHdp * d).toInt(), d))
      } else {
        v.setViewVisibility(R.id.seans_bar, View.GONE)
      }
      mgr.updateAppWidget(id, v)
    }

    private fun paint(v: RemoteViews, snap: Snapshot?) {
      val bg = snap?.bg ?: Color.parseColor("#0B1220")
      v.setInt(R.id.seans_bg, "setColorFilter", bg)
      v.setInt(R.id.seans_bg, "setImageAlpha", 242)
      v.setTextColor(R.id.seans_title, snap?.text ?: Color.WHITE)
      v.setTextColor(R.id.seans_subtitle, snap?.sub ?: Color.parseColor("#94A3B8"))
      v.setTextColor(R.id.seans_countdown, snap?.accent ?: Color.parseColor("#34D399"))
    }

    class State(val title: String, val subtitle: String, val target: Long?)

    fun state(ctx: Context, snap: Snapshot, now: Long): State {
      snap.closed.firstOrNull { now >= it.s && now < it.e }?.let {
        return State(snap.s(ctx, "closed"), "${snap.s(ctx, "opensAt")} ${snap.fmt(it.e)}", it.e)
      }
      val active = snap.windows.filter { it.kind == 's' && now >= it.s && now < it.e }
      val kz = snap.windows.firstOrNull { it.kind == 'k' && now >= it.s && now < it.e }
      val title = when {
        active.isEmpty() -> snap.s(ctx, "noSession")
        else -> active.joinToString(" • ") { it.label + if (it.hol) " (${snap.s(ctx, "holiday")})" else "" }
      }
      data class Next(val t: Long, val label: String)
      val nexts = snap.windows.filter { it.s > now }.map { Next(it.s, it.label) } +
        snap.news.filter { it.t > now }.map { Next(it.t, "${it.ccy} ${it.label}") }
      val next = nexts.minByOrNull { it.t }
      return when {
        kz != null -> State(title, "${kz.label} • ${snap.s(ctx, "ends")} ${snap.fmt(kz.e)}", kz.e)
        next != null -> State(title, "${snap.s(ctx, "next")}: ${next.label} ${snap.fmt(next.t)}", next.t)
        else -> State(title, "", null)
      }
    }

    private fun drawBar(snap: Snapshot, now: Long, w: Int, h: Int, d: Float): Bitmap {
      val bmp = Bitmap.createBitmap(w.coerceAtLeast(10), h.coerceAtLeast(10), Bitmap.Config.ARGB_8888)
      val c = Canvas(bmp)
      val (day0, day1) = snap.dayBounds(now)
      val span = (day1 - day0).toFloat()
      fun x(t: Long) = ((t - day0) / span * w).coerceIn(0f, w.toFloat())
      val p = Paint(Paint.ANTI_ALIAS_FLAG)
      val axisH = 11 * d
      val plotH = h - axisH
      val sessionIds = listOf("sydney", "tokyo", "london", "newyork").filter { sid -> snap.windows.any { it.id == sid } }
      val lanes = sessionIds.size + 1
      val gap = 2 * d
      val laneH = ((plotH - gap * (lanes - 1)) / lanes).coerceAtLeast(3 * d)
      val r = (laneH / 2).coerceAtMost(5 * d)

      // background rail per lane
      p.color = snap.rail
      for (i in 0 until lanes) c.drawRoundRect(RectF(0f, i * (laneH + gap), w.toFloat(), i * (laneH + gap) + laneH), r, r, p)
      // weekend + holidays
      p.color = Color.argb(60, 128, 128, 140)
      for (s in snap.closed + snap.holidays) if (s.e > day0 && s.s < day1) c.drawRect(x(s.s), 0f, x(s.e), plotH, p)
      // sessions
      for ((lane, sid) in sessionIds.withIndex()) {
        for (win in snap.windows.filter { it.id == sid && it.e > day0 && it.s < day1 }) {
          val on = now >= win.s && now < win.e
          p.color = win.color
          p.alpha = if (on) 255 else if (win.hol) 60 else 120
          val top = lane * (laneH + gap)
          c.drawRoundRect(RectF(x(win.s), top, x(win.e), top + laneH), r, r, p)
        }
      }
      // killzones
      val kzTop = sessionIds.size * (laneH + gap)
      for (win in snap.windows.filter { it.kind == 'k' && it.e > day0 && it.s < day1 }) {
        val on = now >= win.s && now < win.e
        p.color = win.color
        p.alpha = if (on) 255 else 130
        c.drawRoundRect(RectF(x(win.s), kzTop, x(win.e), kzTop + laneH), r, r, p)
      }
      // news ticks
      for (n in snap.news.filter { it.t in day0 until day1 }) {
        p.color = if (n.high) Color.parseColor("#EF4444") else Color.parseColor("#F97316")
        p.alpha = 255
        val xx = x(n.t)
        c.drawRect(xx - 1 * d, 0f, xx + 1 * d, plotH, p)
      }
      // now line
      p.color = snap.nowColor
      p.alpha = 255
      val nx = x(now)
      c.drawRect(nx - 1 * d, 0f, nx + 1 * d, plotH, p)
      // axis labels 00 06 12 18
      p.color = snap.sub
      p.textSize = 9 * d
      val cal = Calendar.getInstance(snap.tz())
      for (hh in listOf(0, 6, 12, 18)) {
        cal.timeInMillis = day0
        cal.set(Calendar.HOUR_OF_DAY, hh)
        val tx = x(cal.timeInMillis)
        val label = String.format("%02d", hh)
        val tw = p.measureText(label)
        c.drawText(label, (tx - if (hh == 0) 0f else tw / 2).coerceIn(0f, (w - tw).coerceAtLeast(0f)), h.toFloat() - 1 * d, p)
      }
      return bmp
    }

    /** Wake the widget at the next boundary (session/killzone/news) or in 15 min for the "now" line. */
    private fun scheduleNext(ctx: Context) {
      val snap = Snapshot.load(ctx) ?: return
      val now = System.currentTimeMillis()
      val bounds = snap.windows.flatMap { listOf(it.s, it.e) } + snap.news.map { it.t } + snap.closed.flatMap { listOf(it.s, it.e) } + listOf(snap.dayBounds(now).second)
      val next = (bounds.filter { it > now + 1000 }.minOrNull() ?: (now + 900_000)).coerceAtMost(now + 900_000)
      val intent = Intent(ctx, SessionWidget::class.java).setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE)
        .putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, AppWidgetManager.getInstance(ctx).getAppWidgetIds(ComponentName(ctx, SessionWidget::class.java)))
      val pi = PendingIntent.getBroadcast(ctx, 9, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
      val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
      // Non-wakeup: the widget only needs to be right when the screen is on.
      am.set(AlarmManager.RTC, next + 500, pi)
    }
  }
}
