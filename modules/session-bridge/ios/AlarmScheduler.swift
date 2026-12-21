import Foundation
import SwiftUI
import UserNotifications
#if canImport(AlarmKit)
import AlarmKit
import ActivityKit  // AlarmKit's alert sound type (AlertConfiguration.AlertSound) lives in ActivityKit
#endif

#if canImport(AlarmKit)
@available(iOS 26.0, *)
struct SeansAlarmMetadata: AlarmMetadata {}
#endif

/// Turns PlanItem[] into OS-level alarms.
///  - kind "alarm":  AlarmKit (iOS 26+, authorized) – rings through silent mode & Focus.
///                   Otherwise a time-sensitive UNNotification with the chosen sound (≤30 s).
///  - kind "notify": regular UNNotification (brief, DST notice, stale reminder).
///  - kind "live":   ignored on iOS (Live Activities are started from the app).
enum AlarmScheduler {
  static let center = UNUserNotificationCenter.current()
  static let exemptFromMute: Set<String> = ["brief", "stale", "test"]

  static var alarmKitAvailable: Bool {
    #if canImport(AlarmKit)
    if #available(iOS 26.0, *) { return true }
    #endif
    return false
  }

  static var alarmKitAuthorized: Bool {
    #if canImport(AlarmKit)
    if #available(iOS 26.0, *) { return AlarmManager.shared.authorizationState == .authorized }
    #endif
    return false
  }

  static func requestAlarmKit() async {
    #if canImport(AlarmKit)
    if #available(iOS 26.0, *) {
      if AlarmManager.shared.authorizationState == .notDetermined {
        _ = try? await AlarmManager.shared.requestAuthorization()
      }
    }
    #endif
  }

  static func notificationStatus() async -> String {
    let s = await center.notificationSettings()
    switch s.authorizationStatus {
    case .authorized, .provisional, .ephemeral: return "granted"
    case .denied: return "denied"
    default: return "undetermined"
    }
  }

  static func schedule(planJson: String) async throws -> [String: Any] {
    let items = try JSONDecoder().decode([PlanItemDTO].self, from: Data(planJson.utf8))
    SharedStore.set("plan", planJson)
    let now = Date()
    let muted = SharedStore.mutedUntil / 1000
    let useAlarmKit = alarmKitAuthorized

    center.removeAllPendingNotificationRequests()
    await cancelAllAlarmKit()

    var count = 0
    for item in items where item.date > now {
      if item.kind == "live" { continue }
      if !exemptFromMute.contains(item.category) && item.date.timeIntervalSince1970 < muted { continue }
      if item.kind == "alarm" && useAlarmKit {
        if await scheduleAlarmKit(item) { count += 1; continue }
      }
      try await scheduleNotification(item)
      count += 1
    }
    return ["scheduled": count, "backend": useAlarmKit ? "alarmkit" : "notifications"]
  }

  static func scheduleNotification(_ item: PlanItemDTO) async throws {
    let c = UNMutableNotificationContent()
    c.title = item.title
    c.body = item.body
    c.userInfo = ["id": item.id, "at": item.at, "category": item.category]
    c.threadIdentifier = item.category
    if item.kind == "alarm" {
      if let f = SoundStore.fileName(for: item.sound) {
        c.sound = UNNotificationSound(named: UNNotificationSoundName(f))
      } else {
        c.sound = .default
      }
      c.interruptionLevel = .timeSensitive
      c.relevanceScore = 1
    } else {
      c.sound = .default
      c.interruptionLevel = .active
    }
    // Interval trigger = absolute instant; survives the user changing time zone while travelling.
    let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(1, item.date.timeIntervalSinceNow), repeats: false)
    try await center.add(UNNotificationRequest(identifier: item.id, content: c, trigger: trigger))
  }

  /// Deterministic UUID from the plan id so the same alarm keeps its identity across replans.
  static func uuid(for id: String) -> UUID {
    var h1: UInt64 = 0xcbf2_9ce4_8422_2325
    var h2: UInt64 = 0x8422_2325_cbf2_9ce4
    for b in id.utf8 {
      h1 = (h1 ^ UInt64(b)) &* 0x0000_0100_0000_01b3
      h2 = (h2 &+ UInt64(b)) &* 0x9e37_79b9_7f4a_7c15
    }
    var bytes = [UInt8](repeating: 0, count: 16)
    for i in 0..<8 { bytes[i] = UInt8((h1 >> (8 * UInt64(i))) & 0xff); bytes[8 + i] = UInt8((h2 >> (8 * UInt64(i))) & 0xff) }
    bytes[6] = (bytes[6] & 0x0f) | 0x40
    bytes[8] = (bytes[8] & 0x3f) | 0x80
    return UUID(uuid: (bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5], bytes[6], bytes[7], bytes[8], bytes[9], bytes[10], bytes[11], bytes[12], bytes[13], bytes[14], bytes[15]))
  }

  static func scheduleAlarmKit(_ item: PlanItemDTO) async -> Bool {
    #if canImport(AlarmKit)
    if #available(iOS 26.0, *) {
      let stop = AlarmButton(text: LocalizedStringResource(stringLiteral: SharedStore.get("lang") == "tr" ? "Durdur" : "Stop"), textColor: .white, systemImageName: "stop.circle")
      let title = String(item.title.prefix(60))
      let alert = AlarmPresentation.Alert(title: LocalizedStringResource(stringLiteral: title), stopButton: stop)
      let attributes = AlarmAttributes<SeansAlarmMetadata>(
        presentation: AlarmPresentation(alert: alert),
        metadata: SeansAlarmMetadata(),
        tintColor: Color(red: 0.2, green: 0.83, blue: 0.6)
      )
      let sound: AlertConfiguration.AlertSound
      if let f = SoundStore.fileName(for: item.sound) { sound = .named(f) } else { sound = .default }
      let config = AlarmManager.AlarmConfiguration<SeansAlarmMetadata>.alarm(schedule: .fixed(item.date), attributes: attributes, sound: sound)
      do {
        _ = try await AlarmManager.shared.schedule(id: uuid(for: item.id), configuration: config)
        return true
      } catch {
        return false
      }
    }
    #endif
    return false
  }

  static func cancelAllAlarmKit() async {
    #if canImport(AlarmKit)
    if #available(iOS 26.0, *) {
      if let alarms = try? AlarmManager.shared.alarms {
        for a in alarms { try? AlarmManager.shared.cancel(id: a.id) }
      }
    }
    #endif
  }

  static func cancelAll() async {
    center.removeAllPendingNotificationRequests()
    await cancelAllAlarmKit()
  }

  /// Removes everything that would fire before `until` (ms). Returns how many were removed.
  static func mute(until: Double) async -> Int {
    SharedStore.mutedUntil = until
    let limit = until / 1000
    var removed = 0
    let pending = await center.pendingNotificationRequests()
    let ids = pending.filter { r in
      let cat = r.content.userInfo["category"] as? String ?? ""
      let at = (r.content.userInfo["at"] as? Double ?? .greatestFiniteMagnitude) / 1000
      return at < limit && !exemptFromMute.contains(cat)
    }.map(\.identifier)
    center.removePendingNotificationRequests(withIdentifiers: ids)
    removed += ids.count
    #if canImport(AlarmKit)
    if #available(iOS 26.0, *) {
      if let alarms = try? AlarmManager.shared.alarms {
        for a in alarms {
          if case .fixed(let d)? = a.schedule, d.timeIntervalSince1970 < limit {
            try? AlarmManager.shared.cancel(id: a.id)
            removed += 1
          }
        }
      }
    }
    #endif
    return removed
  }
}
