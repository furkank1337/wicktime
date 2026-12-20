package net.fksec.wicktime.bridge

import android.content.Context

/**
 * Native strings follow the in-app language (JS writes Prefs "lang"), not the system locale,
 * so the tile, channels and alarm screen match what the user picked in Settings.
 */
object L10n {
  private val en = mapOf(
    "stop" to "Stop",
    "tile_mute" to "Mute today",
    "tile_muted" to "Muted today",
    "ch_alarm" to "Session alarms",
    "ch_fallback" to "Session alarms (fallback)",
    "ch_info" to "Updates",
    "ch_live" to "Live countdown",
    "closed" to "Market closed",
    "opensAt" to "Opens",
    "noSession" to "No session",
    "next" to "Next",
    "ends" to "ends",
    "holiday" to "holiday",
    "muted" to "muted",
    "openApp" to "Open the app to update",
    "title" to "Sessions",
    "live_body" to "Time until it starts",
  )
  private val tr = mapOf(
    "stop" to "Durdur",
    "tile_mute" to "Bugünü sustur",
    "tile_muted" to "Bugün sessiz",
    "ch_alarm" to "Seans alarmları",
    "ch_fallback" to "Seans alarmları (yedek)",
    "ch_info" to "Bilgilendirme",
    "ch_live" to "Canlı geri sayım",
    "closed" to "Piyasa kapalı",
    "opensAt" to "Açılış",
    "noSession" to "Seans yok",
    "next" to "Sonraki",
    "ends" to "bitiş",
    "holiday" to "tatil",
    "muted" to "sessiz",
    "openApp" to "Güncellemek için uygulamayı aç",
    "title" to "Seanslar",
    "live_body" to "Başlamasına kalan süre",
  )

  fun lang(ctx: Context): String = Prefs.get(ctx, "lang") ?: "en"

  fun t(ctx: Context, key: String): String = (if (lang(ctx) == "tr") tr else en)[key] ?: en[key] ?: key
}
