import Foundation
import SwiftUI

/// Mirror of src/engine/snapshot.ts (times are UTC epoch seconds).
struct Snap: Decodable {
  struct W: Decodable {
    let id: String
    let k: String
    let label: String
    let short: String
    let color: String
    let s: Double
    let e: Double
    let hol: Int?
    var start: Date { Date(timeIntervalSince1970: s) }
    var end: Date { Date(timeIntervalSince1970: e) }
    var isSession: Bool { k == "s" }
  }

  struct N: Decodable {
    let id: String
    let t: Double
    let label: String
    let ccy: String
    let imp: String
    var date: Date { Date(timeIntervalSince1970: t) }
  }

  struct Span: Decodable {
    let s: Double
    let e: Double
  }

  struct H: Decodable {
    let s: Double
    let e: Double
    let label: String
    let kind: String
  }

  struct Theme: Decodable {
    let bg: String
    let text: String
    let sub: String
    let accent: String
    let rail: String
    let now: String
    let dark: Bool
    static let fallback = Theme(bg: "#0B1220", text: "#F8FAFC", sub: "#94A3B8", accent: "#34D399", rail: "#1F2937", now: "#FFFFFF", dark: true)
    var bgC: Color { Color(hex: bg) }
    var textC: Color { Color(hex: text) }
    var subC: Color { Color(hex: sub) }
    var accentC: Color { Color(hex: accent) }
    var railC: Color { Color(hex: rail) }
    var nowC: Color { Color(hex: now) }
  }

  let v: Int
  let generatedAt: Double
  let validUntil: Double
  let displayZone: String
  let use24h: Bool
  let mutedUntil: Double
  let weeklyClose: Double
  let windows: [W]
  let news: [N]
  let closed: [Span]
  let holidays: [H]
  let theme: Theme?
  let str: [String: String]?

  var th: Theme { theme ?? .fallback }
  /// Localized string from the snapshot, falling back to the widget's own table.
  func s(_ key: String) -> String { str?[key].flatMap { $0.isEmpty ? nil : $0 } ?? WL.t(key) }

  static var groupId: String {
    (Bundle.main.object(forInfoDictionaryKey: "WicktimeAppGroup") as? String) ?? "group.net.fksec.wicktime"
  }

  static func load() -> Snap? {
    guard let s = UserDefaults(suiteName: groupId)?.string(forKey: "snapshot") else { return nil }
    return try? JSONDecoder().decode(Snap.self, from: Data(s.utf8))
  }

  var timeZone: TimeZone {
    displayZone == "device" ? .current : (TimeZone(identifier: displayZone) ?? .current)
  }

  var calendar: Calendar {
    var c = Calendar(identifier: .gregorian)
    c.timeZone = timeZone
    return c
  }

  func dayBounds(_ now: Date) -> (Date, Date) {
    let start = calendar.startOfDay(for: now)
    let end = calendar.date(byAdding: .day, value: 1, to: start) ?? start.addingTimeInterval(86_400)
    return (start, end)
  }

  func fmt(_ d: Date) -> String {
    let f = DateFormatter()
    f.timeZone = timeZone
    f.locale = Locale(identifier: use24h ? "tr_TR" : "en_US")
    f.dateFormat = use24h ? "HH:mm" : "h:mm a"
    return f.string(from: d)
  }

  func isStale(_ now: Date) -> Bool { now.timeIntervalSince1970 > validUntil }
  func isMuted(_ now: Date) -> Bool { now.timeIntervalSince1970 < mutedUntil }

  /// Every instant at which what the widget shows changes.
  func boundaries(from: Date, to: Date) -> [Date] {
    var out: [Double] = []
    for w in windows { out.append(w.s); out.append(w.e) }
    for n in news { out.append(n.t) }
    for c in closed { out.append(c.s); out.append(c.e) }
    let a = from.timeIntervalSince1970
    let b = to.timeIntervalSince1970
    return out.filter { $0 > a && $0 < b }.map { Date(timeIntervalSince1970: $0) }
  }

  struct State {
    let title: String
    let subtitle: String
    let target: Date?
    let color: Color
    let progress: Double? // elapsed fraction of the active session/killzone
    let short: String
  }

  func state(at now: Date) -> State {
    let t = now.timeIntervalSince1970
    if let c = closed.first(where: { t >= $0.s && t < $0.e }) {
      return State(title: s("closed"), subtitle: "\(s("opensAt")) \(fmt(Date(timeIntervalSince1970: c.e)))", target: Date(timeIntervalSince1970: c.e), color: .gray, progress: nil, short: WL.t("closedShort"))
    }
    let active = windows.filter { $0.isSession && t >= $0.s && t < $0.e }
    let kz = windows.first { !$0.isSession && t >= $0.s && t < $0.e }
    let title = active.isEmpty ? s("noSession") : active.map { $0.label + (($0.hol ?? 0) == 1 ? " (\(s("holiday")))" : "") }.joined(separator: " • ")
    let color = Color(hex: active.last?.color ?? "#64748B")
    let short = active.map(\.short).joined(separator: "·")
    let main = active.last
    let progress = main.map { (t - $0.s) / max(1, $0.e - $0.s) }
    if let kz {
      return State(title: title, subtitle: "\(kz.label) • \(s("ends")) \(fmt(kz.end))", target: kz.end, color: color, progress: progress, short: short.isEmpty ? kz.short : short)
    }
    let nextWin = windows.filter { $0.s > t }.min { $0.s < $1.s }
    let nextNews = news.filter { $0.t > t }.min { $0.t < $1.t }
    if let nw = nextWin, nextNews == nil || nw.s <= nextNews!.t {
      return State(title: title, subtitle: "\(s("next")): \(nw.label) \(fmt(nw.start))", target: nw.start, color: color, progress: progress, short: short.isEmpty ? "—" : short)
    }
    if let nn = nextNews {
      return State(title: title, subtitle: "\(s("next")): \(nn.ccy) \(nn.label) \(fmt(nn.date))", target: nn.date, color: color, progress: progress, short: short.isEmpty ? "—" : short)
    }
    return State(title: title, subtitle: "", target: nil, color: color, progress: progress, short: short)
  }
}

extension Color {
  init(hex: String) {
    var s = hex.trimmingCharacters(in: .whitespacesAndNewlines)
    if s.hasPrefix("#") { s.removeFirst() }
    var v: UInt64 = 0
    Scanner(string: s).scanHexInt64(&v)
    if s.count == 8 {
      self.init(.sRGB, red: Double((v >> 24) & 0xff) / 255, green: Double((v >> 16) & 0xff) / 255, blue: Double((v >> 8) & 0xff) / 255, opacity: Double(v & 0xff) / 255)
    } else {
      self.init(.sRGB, red: Double((v >> 16) & 0xff) / 255, green: Double((v >> 8) & 0xff) / 255, blue: Double(v & 0xff) / 255, opacity: 1)
    }
  }
}
