package net.fksec.wicktime.bridge

import android.content.ComponentName
import android.content.Context
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import java.util.Calendar

/** Quick Settings tile: "Mute today" – cancels today's alarms without opening the app. */
class MuteTileService : TileService() {
  companion object {
    /** Ask the system to re-bind the tile so its label/state follow a language or mute change. */
    fun refresh(ctx: Context) {
      try { TileService.requestListeningState(ctx, ComponentName(ctx, MuteTileService::class.java)) } catch (_: Exception) {}
    }
  }

  override fun onStartListening() {
    super.onStartListening()
    render()
  }

  override fun onClick() {
    super.onClick()
    val now = System.currentTimeMillis()
    if (Prefs.mutedUntil(this) > now) {
      AlarmScheduler.mute(this, 0L)
      Prefs.set(this, "pendingAction", "muted:0")
    } else {
      val end = endOfToday()
      AlarmScheduler.mute(this, end)
      Prefs.set(this, "pendingAction", "muted:$end")
    }
    SessionWidget.updateAll(this)
    render()
  }

  private fun endOfToday(): Long = Calendar.getInstance().apply {
    add(Calendar.DAY_OF_MONTH, 1)
    set(Calendar.HOUR_OF_DAY, 0)
    set(Calendar.MINUTE, 0)
    set(Calendar.SECOND, 0)
    set(Calendar.MILLISECOND, 0)
  }.timeInMillis

  private fun render() {
    val tile = qsTile ?: return
    val muted = Prefs.mutedUntil(this) > System.currentTimeMillis()
    tile.state = if (muted) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
    tile.label = L10n.t(this, if (muted) "tile_muted" else "tile_mute")
    tile.updateTile()
  }
}
