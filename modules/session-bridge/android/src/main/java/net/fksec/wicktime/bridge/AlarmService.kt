package net.fksec.wicktime.bridge

import android.app.Notification
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.VibrationEffect
import android.os.Vibrator
import org.json.JSONObject

/**
 * Plays the alarm sound on the alarm stream (respects alarm volume, ignores ringer mode)
 * and shows a full-screen notification. Stops after 60 s or on "Durdur".
 */
class AlarmService : Service() {
  companion object {
    const val ACTION_RING = "net.fksec.wicktime.RING"
    const val ACTION_STOP = "net.fksec.wicktime.STOP"
    private const val MAX_RING_MS = 60_000L

    fun stopIntent(ctx: Context): PendingIntent =
      PendingIntent.getService(ctx, 2, Intent(ctx, AlarmService::class.java).setAction(ACTION_STOP), PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)

    fun fullScreenIntent(ctx: Context, item: PlanItem): PendingIntent {
      val i = Intent(ctx, AlarmActivity::class.java)
        .putExtra("title", item.title)
        .putExtra("body", item.body)
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_USER_ACTION)
      return PendingIntent.getActivity(ctx, 3, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    fun buildNotification(ctx: Context, item: PlanItem, channel: String): Notification {
      Notifications.ensureChannels(ctx)
      val b = Notifications.builder(ctx, channel)
        .setSmallIcon(R.drawable.seans_ic_stat)
        .setContentTitle(item.title)
        .setContentText(item.body)
        .setStyle(Notification.BigTextStyle().bigText(item.body))
        .setCategory(Notification.CATEGORY_ALARM)
        .setPriority(Notification.PRIORITY_MAX)
        .setVisibility(Notification.VISIBILITY_PUBLIC)
        .setFullScreenIntent(fullScreenIntent(ctx, item), true)
        .setContentIntent(Notifications.launchIntent(ctx))
        .setDeleteIntent(stopIntent(ctx))
        .setOngoing(true)
      if (Build.VERSION.SDK_INT >= 26) b.setTimeoutAfter(MAX_RING_MS + 5_000)
      b.addAction(Notification.Action.Builder(null, L10n.t(ctx, "stop"), stopIntent(ctx)).build())
      return b.build()
    }

    /** No foreground service available: insistent notification on the alarm-sound channel. */
    fun postFallback(ctx: Context, item: PlanItem) {
      val n = buildNotification(ctx, item, Notifications.CH_FALLBACK)
      n.flags = n.flags or Notification.FLAG_INSISTENT
      Notifications.manager(ctx).notify(Notifications.ID_RINGING, n)
    }
  }

  private var player: MediaPlayer? = null
  private val handler = Handler(Looper.getMainLooper())
  private val autoStop = Runnable { stopRinging() }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_STOP) {
      stopRinging()
      return START_NOT_STICKY
    }
    val raw = intent?.getStringExtra("item")
    val item = raw?.let { try { PlanItem.fromJson(JSONObject(it)) } catch (_: Exception) { null } }
    if (item == null) {
      stopSelf()
      return START_NOT_STICKY
    }
    val n = buildNotification(this, item, Notifications.CH_ALARM)
    try {
      if (Build.VERSION.SDK_INT >= 34) startForeground(Notifications.ID_RINGING, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SYSTEM_EXEMPTED)
      else startForeground(Notifications.ID_RINGING, n)
    } catch (_: Exception) {
      postFallback(this, item)
      stopSelf()
      return START_NOT_STICKY
    }
    play(item.sound)
    vibrate()
    handler.removeCallbacks(autoStop)
    handler.postDelayed(autoStop, MAX_RING_MS)
    return START_NOT_STICKY
  }

  private fun play(soundId: String) {
    player?.release()
    val uri = Notifications.soundUri(this, soundId) ?: Notifications.soundUri(this, "default") ?: return
    player = try {
      MediaPlayer().apply {
        setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
        setDataSource(this@AlarmService, uri)
        isLooping = true
        prepare()
        start()
      }
    } catch (_: Exception) {
      null
    }
  }

  @Suppress("DEPRECATION")
  private fun vibrate() {
    val v = getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator ?: return
    val pattern = longArrayOf(0, 600, 400, 600, 400, 600)
    if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createWaveform(pattern, -1)) else v.vibrate(pattern, -1)
  }

  private fun stopRinging() {
    handler.removeCallbacks(autoStop)
    player?.let { try { it.stop() } catch (_: Exception) {}; it.release() }
    player = null
    stopForeground(Service.STOP_FOREGROUND_REMOVE)
    Notifications.manager(this).cancel(Notifications.ID_RINGING)
    AlarmActivity.finishIfShowing()
    stopSelf()
  }

  override fun onDestroy() {
    handler.removeCallbacks(autoStop)
    player?.release()
    player = null
    super.onDestroy()
  }
}
