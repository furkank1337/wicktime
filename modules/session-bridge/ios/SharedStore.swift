import Foundation

/// App Group backed key/value store shared with the widget extension.
enum SharedStore {
  static var groupId: String {
    if let g = Bundle.main.object(forInfoDictionaryKey: "WicktimeAppGroup") as? String, !g.isEmpty { return g }
    return "group." + (Bundle.main.bundleIdentifier ?? "net.fksec.wicktime")
  }

  static var defaults: UserDefaults {
    UserDefaults(suiteName: groupId) ?? .standard
  }

  static func get(_ key: String) -> String? { defaults.string(forKey: key) }

  static func set(_ key: String, _ value: String?) {
    if let v = value { defaults.set(v, forKey: key) } else { defaults.removeObject(forKey: key) }
  }

  static var mutedUntil: Double {
    get { defaults.double(forKey: "mutedUntil") }
    set { defaults.set(newValue, forKey: "mutedUntil") }
  }

  /// Library/Sounds of the app container – the folder UNNotificationSound reads custom files from.
  static var soundsDir: URL {
    let lib = FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask)[0]
    let dir = lib.appendingPathComponent("Sounds", isDirectory: true)
    try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    return dir
  }
}

struct PlanItemDTO: Decodable {
  let id: String
  let at: Double
  let kind: String
  let category: String
  let title: String
  let body: String
  let sound: String
  let target: Double?

  var date: Date { Date(timeIntervalSince1970: at / 1000) }
}
