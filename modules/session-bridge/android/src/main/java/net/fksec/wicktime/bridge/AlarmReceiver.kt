package net.fksec.wicktime.bridge

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONObject

class AlarmReceiver : BroadcastReceiver() {
  override fun onReceive(ctx: Context, intent: Intent) {
    val raw = intent.getStringExtra("item") ?: return
    val item = try { PlanItem.fromJson(JSONObject(raw)) } catch (_: Exception) { return }
    if (item.at < Prefs.mutedUntil(ctx) && item.category !in Prefs.MUTE_EXEMPT) return
    when (item.kind) {
      "alarm" -> ring(ctx, item)
      "live" -> Notifications.postLive(ctx, item)
      else -> Notifications.postInfo(ctx, item)
    }
    SessionWidget.updateAll(ctx)
  }

  private fun ring(ctx: Context, item: PlanItem) {
    val svc = Intent(ctx, AlarmService::class.java).setAction(AlarmService.ACTION_RING).putExtra("item", item.toJson().toString())
    try {
      if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(svc) else ctx.startService(svc)
    } catch (_: Exception) {
      // FGS start refused (OEM restrictions / missing exemption): ring with an insistent notification instead.
      AlarmService.postFallback(ctx, item)
    }
  }
}

class BootReceiver : BroadcastReceiver() {
  override fun onReceive(ctx: Context, intent: Intent) {
    AlarmScheduler.restore(ctx)
    SessionWidget.updateAll(ctx)
  }
}
