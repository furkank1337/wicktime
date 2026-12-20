package net.fksec.wicktime.bridge

import android.Manifest
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class SessionBridgeModule : Module() {
  private val ctx: Context
    get() = appContext.reactContext?.applicationContext ?: throw CodedException("Context yok")

  override fun definition() = ModuleDefinition {
    Name("SessionBridge")

    OnCreate {
      appContext.reactContext?.let { Notifications.ensureChannels(it) }
    }

    Function("getItem") { key: String -> Prefs.get(ctx, key) }

    Function("setItem") { key: String, value: String ->
      val changed = Prefs.get(ctx, key) != value
      Prefs.set(ctx, key, value)
      if (key == "lang" && changed) {
        Notifications.ensureChannels(ctx) // re-creating a channel with the same id renames it
        MuteTileService.refresh(ctx)
      }
    }

    Function("setWidgetSnapshot") { json: String ->
      Prefs.set(ctx, "snapshot", json)
      SessionWidget.updateAll(ctx)
    }

    Function("consumePendingAction") {
      val a = Prefs.get(ctx, "pendingAction")
      Prefs.set(ctx, "pendingAction", null)
      a
    }

    AsyncFunction("getCapabilities") { capabilities() }

    AsyncFunction("requestPermissions") { promise: Promise ->
      if (Build.VERSION.SDK_INT >= 33 && ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
        val perms = appContext.permissions
        if (perms == null) {
          promise.resolve(capabilities())
        } else {
          perms.askForPermissions({ _ -> promise.resolve(capabilities()) }, Manifest.permission.POST_NOTIFICATIONS)
        }
      } else {
        promise.resolve(capabilities())
      }
    }

    AsyncFunction("schedule") { planJson: String ->
      val n = AlarmScheduler.schedule(ctx, planJson)
      mapOf("scheduled" to n, "backend" to if (AlarmScheduler.canExact(ctx)) "alarmmanager-exact" else "alarmmanager-inexact")
    }

    AsyncFunction("cancelAll") { AlarmScheduler.clearPlan(ctx) }

    AsyncFunction("muteUntil") { untilMs: Double -> AlarmScheduler.mute(ctx, untilMs.toLong()) }

    AsyncFunction("listSounds") { SoundStore.list(ctx) }

    AsyncFunction("importSound") { uri: String, name: String -> SoundStore.import(ctx, uri, name) }

    AsyncFunction("deleteSound") { id: String -> SoundStore.delete(ctx, id) }

    AsyncFunction("previewSound") { id: String -> SoundStore.preview(ctx, id) }

    AsyncFunction("stopPreview") { SoundStore.stop() }

    // Live Activities are iOS-only; Android countdowns come from "live" plan items.
    AsyncFunction("startLiveActivity") { _: String -> null as String? }

    AsyncFunction("endLiveActivities") { Notifications.manager(ctx).cancel(Notifications.ID_LIVE) }

    AsyncFunction("openSettings") { kind: String ->
      val pkg = ctx.packageName
      val intent = when {
        kind == "exactAlarm" && Build.VERSION.SDK_INT >= 31 ->
          Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:$pkg"))
        kind == "fullScreen" && Build.VERSION.SDK_INT >= 34 ->
          Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:$pkg"))
        kind == "notifications" && Build.VERSION.SDK_INT >= 26 ->
          Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, pkg)
        else -> Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$pkg"))
      }
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      ctx.startActivity(intent)
    }
  }

  private fun capabilities(): Map<String, Any> {
    val nm = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    val notif = when {
      Build.VERSION.SDK_INT >= 33 && ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED -> "undetermined"
      !nm.areNotificationsEnabled() -> "denied"
      else -> "granted"
    }
    return mapOf(
      "platform" to "android",
      "osVersion" to Build.VERSION.RELEASE,
      "alarmKit" to false,
      "alarmKitAuthorized" to false,
      "liveActivities" to true,
      "notifications" to notif,
      "exactAlarms" to AlarmScheduler.canExact(ctx),
      "fullScreenIntent" to (Build.VERSION.SDK_INT < 34 || nm.canUseFullScreenIntent()),
    )
  }
}
