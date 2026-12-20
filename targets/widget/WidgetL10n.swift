import Foundation
import SwiftUI

/// Widget-side strings and theme. The app writes its language to the App Group ("lang") and puts
/// localized widget strings + theme colors into the snapshot; these are the fallbacks.
enum WL {
  static var lang: String { UserDefaults(suiteName: Snap.groupId)?.string(forKey: "lang") ?? "en" }

  private static let en: [String: String] = [
    "closed": "Market closed", "opensAt": "Opens", "noSession": "No session", "next": "Next", "ends": "ends",
    "holiday": "holiday", "muted": "muted", "openApp": "Open the app to update", "title": "Sessions",
    "started": "Started", "closedShort": "CLOSED",
  ]
  private static let tr: [String: String] = [
    "closed": "Piyasa kapalı", "opensAt": "Açılış", "noSession": "Seans yok", "next": "Sonraki", "ends": "bitiş",
    "holiday": "tatil", "muted": "sessiz", "openApp": "Güncellemek için uygulamayı aç", "title": "Seanslar",
    "started": "Başladı", "closedShort": "KAPALI",
  ]

  static func t(_ key: String) -> String { (lang == "tr" ? tr : en)[key] ?? en[key] ?? key }

  /// Theme of the last snapshot (Live Activity has no snapshot of its own).
  static var theme: Snap.Theme { Snap.load()?.theme ?? .fallback }
}
