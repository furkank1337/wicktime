import AppIntents
import Foundation

/// Compiled into BOTH the app and the widget extension (targets/widget/_shared).
/// The Control Center button / Action button runs it: it leaves a note in the App Group
/// and opens the app with wicktime://mute-today, where JS cancels today's alarms and replans.
@available(iOS 18.0, *)
struct MuteTodayIntent: AppIntent {
  static let title: LocalizedStringResource = "Mute today"
  static let description = IntentDescription("Silences today's Wicktime session, killzone and news alarms.")
  static let openAppWhenRun: Bool = true

  func perform() async throws -> some IntentResult & OpensIntent {
    let group = (Bundle.main.object(forInfoDictionaryKey: "WicktimeAppGroup") as? String) ?? "group.net.fksec.wicktime"
    UserDefaults(suiteName: group)?.set("mute-today", forKey: "pendingAction")
    return .result(opensIntent: OpenURLIntent(URL(string: "wicktime://mute-today")!))
  }
}
