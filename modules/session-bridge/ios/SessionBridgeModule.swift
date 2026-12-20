import ExpoModulesCore
import UIKit
import UserNotifications
import WidgetKit

public class SessionBridgeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SessionBridge")

    OnCreate {
      SoundStore.ensureBuiltinsInstalled()
      // Show banners + play the alarm sound even while the app is in the foreground.
      if UNUserNotificationCenter.current().delegate == nil {
        UNUserNotificationCenter.current().delegate = ForegroundPresenter.shared
      }
    }

    Function("getItem") { (key: String) -> String? in
      SharedStore.get(key)
    }

    Function("setItem") { (key: String, value: String) in
      SharedStore.set(key, value)
    }

    Function("setWidgetSnapshot") { (json: String) in
      SharedStore.set("snapshot", json)
      WidgetCenter.shared.reloadAllTimelines()
    }

    Function("consumePendingAction") { () -> String? in
      let a = SharedStore.get("pendingAction")
      SharedStore.set("pendingAction", nil)
      return a
    }

    AsyncFunction("getCapabilities") { () async -> [String: Any] in
      await Self.capabilities()
    }

    AsyncFunction("requestPermissions") { () async -> [String: Any] in
      _ = try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge])
      await AlarmScheduler.requestAlarmKit()
      return await Self.capabilities()
    }

    AsyncFunction("schedule") { (planJson: String) async throws -> [String: Any] in
      try await AlarmScheduler.schedule(planJson: planJson)
    }

    AsyncFunction("cancelAll") { () async in
      await AlarmScheduler.cancelAll()
    }

    AsyncFunction("muteUntil") { (untilMs: Double) async -> Int in
      await AlarmScheduler.mute(until: untilMs)
    }

    AsyncFunction("listSounds") { () -> [[String: Any]] in
      SoundStore.list()
    }

    AsyncFunction("importSound") { (uri: String, name: String) throws -> [String: Any] in
      guard let url = URL(string: uri) else { throw NSError(domain: "Seans", code: 3, userInfo: [NSLocalizedDescriptionKey: "Invalid file"]) }
      return try SoundStore.importSound(from: url, name: name)
    }

    AsyncFunction("deleteSound") { (id: String) in
      SoundStore.delete(id: id)
    }

    AsyncFunction("previewSound") { (id: String) throws in
      try SoundStore.preview(id: id)
    }.runOnQueue(.main)

    AsyncFunction("stopPreview") { () in
      SoundStore.stop()
    }.runOnQueue(.main)

    AsyncFunction("startLiveActivity") { (json: String) async throws -> String? in
      try await LiveActivityController.start(json: json)
    }

    AsyncFunction("endLiveActivities") { () async in
      await LiveActivityController.endAll()
    }

    AsyncFunction("openSettings") { (kind: String) in
      var s = UIApplication.openSettingsURLString
      if kind == "notifications", #available(iOS 16.0, *) { s = UIApplication.openNotificationSettingsURLString }
      if let url = URL(string: s) { UIApplication.shared.open(url) }
    }.runOnQueue(.main)
  }

  static func capabilities() async -> [String: Any] {
    [
      "platform": "ios",
      "osVersion": UIDevice.current.systemVersion,
      "alarmKit": AlarmScheduler.alarmKitAvailable,
      "alarmKitAuthorized": AlarmScheduler.alarmKitAuthorized,
      "liveActivities": LiveActivityController.supported,
      "notifications": await AlarmScheduler.notificationStatus(),
      "exactAlarms": true,
      "fullScreenIntent": true,
    ]
  }
}

final class ForegroundPresenter: NSObject, UNUserNotificationCenterDelegate {
  static let shared = ForegroundPresenter()

  func userNotificationCenter(
    _ center: UNUserNotificationCenter,
    willPresent notification: UNNotification,
    withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
  ) {
    completionHandler([.banner, .list, .sound])
  }
}
