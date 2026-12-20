package net.fksec.wicktime.bridge

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.SystemClock

object Notifications {
  const val CH_ALARM = "seans_alarm_v1"
  const val CH_INFO = "seans_info_v1"
  const val CH_LIVE = "seans_live_v1"
  const val CH_FALLBACK = "seans_alarm_fallback_v1"
  const val ID_RINGING = 7101
  const val ID_LIVE = 7102

  fun manager(ctx: Context) = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  fun ensureChannels(ctx: Context) {
    if (Build.VERSION.SDK_INT < 26) return
    val nm = manager(ctx)
    val alarm = NotificationChannel(CH_ALARM, L10n.t(ctx, "ch_alarm"), NotificationManager.IMPORTANCE_HIGH).apply {
      setSound(null, null) // AlarmService plays the sound itself (custom files + looping)
      enableVibration(true)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    val fallback = NotificationChannel(CH_FALLBACK, L10n.t(ctx, "ch_fallback"), NotificationManager.IMPORTANCE_HIGH).apply {
      setSound(
        RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM),
        AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build(),
      )
      enableVibration(true)
    }
    val info = NotificationChannel(CH_INFO, L10n.t(ctx, "ch_info"), NotificationManager.IMPORTANCE_DEFAULT)
    val live = NotificationChannel(CH_LIVE, L10n.t(ctx, "ch_live"), NotificationManager.IMPORTANCE_DEFAULT).apply {
      setSound(null, null)
      enableVibration(false)
      setShowBadge(false)
    }
    nm.createNotificationChannels(listOf(alarm, fallback, info, live))
  }

  @Suppress("DEPRECATION")
  fun builder(ctx: Context, channel: String): Notification.Builder =
    if (Build.VERSION.SDK_INT >= 26) Notification.Builder(ctx, channel) else Notification.Builder(ctx)

  fun launchIntent(ctx: Context): PendingIntent {
    val i = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName) ?: Intent()
    i.flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
    return PendingIntent.getActivity(ctx, 1, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }

  fun postInfo(ctx: Context, item: PlanItem) {
    ensureChannels(ctx)
    val n = builder(ctx, CH_INFO)
      .setSmallIcon(R.drawable.seans_ic_stat)
      .setContentTitle(item.title)
      .setContentText(item.body)
      .setStyle(Notification.BigTextStyle().bigText(item.body))
      .setContentIntent(launchIntent(ctx))
      .setAutoCancel(true)
      .build()
    manager(ctx).notify(item.id.hashCode(), n)
  }

  /** Ongoing countdown (Android 16 promotes it to a Live Update when allowed). */
  fun postLive(ctx: Context, item: PlanItem) {
    ensureChannels(ctx)
    val now = System.currentTimeMillis()
    if (item.target <= now) return
    val b = builder(ctx, CH_LIVE)
      .setSmallIcon(R.drawable.seans_ic_stat)
      .setContentTitle(item.title)
      .setContentText(L10n.t(ctx, "live_body"))
      .setStyle(Notification.BigTextStyle().bigText(L10n.t(ctx, "live_body")))
      .setWhen(item.target)
      .setShowWhen(true)
      .setUsesChronometer(true)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setContentIntent(launchIntent(ctx))
      .setCategory(Notification.CATEGORY_PROGRESS)
    if (Build.VERSION.SDK_INT >= 24) b.setChronometerCountDown(true)
    if (Build.VERSION.SDK_INT >= 26) b.setTimeoutAfter(item.target - now + 60_000)
    // Notification.EXTRA_REQUEST_PROMOTED_ONGOING (API 36). Ignored on older releases.
    b.extras.putBoolean("android.requestPromotedOngoing", true)
    manager(ctx).notify(ID_LIVE, b.build())
  }

  fun soundUri(ctx: Context, soundId: String): Uri? {
    if (soundId == "default") return RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
    val res = ctx.resources.getIdentifier(soundId, "raw", ctx.packageName)
    if (res != 0) return Uri.parse("android.resource://${ctx.packageName}/$res")
    val f = SoundStore.fileFor(ctx, soundId) ?: return null
    return Uri.fromFile(f)
  }

  fun elapsedBase(target: Long): Long = SystemClock.elapsedRealtime() + (target - System.currentTimeMillis())
}
