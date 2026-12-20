import SwiftUI
import WidgetKit

struct SessionEntry: TimelineEntry {
  let date: Date
  let snap: Snap?
}

struct SessionProvider: TimelineProvider {
  func placeholder(in context: Context) -> SessionEntry { SessionEntry(date: Date(), snap: nil) }

  func getSnapshot(in context: Context, completion: @escaping (SessionEntry) -> Void) {
    completion(SessionEntry(date: Date(), snap: Snap.load()))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<SessionEntry>) -> Void) {
    let now = Date()
    guard let snap = Snap.load() else {
      completion(Timeline(entries: [SessionEntry(date: now, snap: nil)], policy: .after(now.addingTimeInterval(3600))))
      return
    }
    // Entries at every boundary plus every 10 min (moves the "now" line) for the next 12 hours.
    let horizon = now.addingTimeInterval(12 * 3600)
    var dates = Set<Date>([now])
    var t = now
    while t < horizon {
      t = t.addingTimeInterval(600)
      dates.insert(t)
    }
    for b in snap.boundaries(from: now, to: horizon) { dates.insert(b.addingTimeInterval(1)) }
    let entries = dates.sorted().map { SessionEntry(date: $0, snap: snap) }
    completion(Timeline(entries: entries, policy: .atEnd))
  }
}

struct CountdownText: View {
  let target: Date?
  var body: some View {
    if let target, target > Date() {
      Text(target, style: .timer).monospacedDigit()
    } else {
      Text("—")
    }
  }
}

struct SessionWidgetView: View {
  @Environment(\.widgetFamily) var family
  let entry: SessionEntry

  var body: some View {
    Group {
      if let snap = entry.snap, !snap.isStale(entry.date) {
        content(snap, snap.state(at: entry.date))
      } else {
        VStack(alignment: .leading, spacing: 4) {
          Text(entry.snap?.s("title") ?? WL.t("title")).font(.headline).foregroundStyle(entry.snap?.th.textC ?? .primary)
          Text(entry.snap?.s("openApp") ?? WL.t("openApp")).font(.caption).foregroundStyle(entry.snap?.th.subC ?? .secondary)
        }
      }
    }
    .widgetURL(URL(string: "wicktime://today"))
    .containerBackground(for: .widget) { (entry.snap?.th ?? .fallback).bgC }
  }

  @ViewBuilder
  func content(_ snap: Snap, _ st: Snap.State) -> some View {
    switch family {
    case .accessoryInline:
      HStack(spacing: 4) {
        Text(st.short.isEmpty ? "Wicktime" : st.short)
        if let tg = st.target { Text(tg, style: .timer) }
      }
    case .accessoryCircular:
      if let p = st.progress {
        Gauge(value: min(1, max(0, p))) { Text(st.short) } currentValueLabel: { Text(st.short).font(.system(size: 10, weight: .bold)) }
          .gaugeStyle(.accessoryCircularCapacity)
      } else {
        VStack(spacing: 0) {
          Image(systemName: "timer")
          CountdownText(target: st.target).font(.system(size: 10, weight: .semibold)).minimumScaleFactor(0.5)
        }
      }
    case .accessoryRectangular:
      VStack(alignment: .leading, spacing: 1) {
        HStack {
          Text(st.title).font(.headline).lineLimit(1)
          Spacer(minLength: 2)
          if snap.isMuted(entry.date) { Image(systemName: "bell.slash.fill").font(.caption2) }
        }
        Text(st.subtitle).font(.caption2).lineLimit(1)
        CountdownText(target: st.target).font(.caption.weight(.semibold))
      }
    case .systemSmall:
      VStack(alignment: .leading, spacing: 4) {
        HStack(spacing: 6) {
          Circle().fill(st.color).frame(width: 8, height: 8)
          Text(st.title).font(.system(size: 14, weight: .bold)).foregroundStyle(snap.th.textC).lineLimit(2).minimumScaleFactor(0.7)
        }
        Text(st.subtitle).font(.system(size: 11)).foregroundStyle(snap.th.subC).lineLimit(2)
        Spacer(minLength: 0)
        CountdownText(target: st.target).font(.system(size: 22, weight: .bold, design: .rounded)).foregroundStyle(snap.th.accentC)
        SessionBar(snap: snap, now: entry.date, showAxis: false).frame(height: 18)
      }
    default:
      VStack(alignment: .leading, spacing: 6) {
        HStack(alignment: .firstTextBaseline) {
          Circle().fill(st.color).frame(width: 8, height: 8)
          Text(st.title).font(.system(size: 15, weight: .bold)).foregroundStyle(snap.th.textC).lineLimit(1)
          Spacer()
          if snap.isMuted(entry.date) { Image(systemName: "bell.slash.fill").foregroundStyle(snap.th.subC) }
          CountdownText(target: st.target).font(.system(size: 15, weight: .bold, design: .rounded)).foregroundStyle(snap.th.accentC)
        }
        Text(st.subtitle).font(.system(size: 12)).foregroundStyle(snap.th.subC).lineLimit(1)
        SessionBar(snap: snap, now: entry.date)
      }
    }
  }
}

struct SessionWidget: Widget {
  let kind = "SeansSessionWidget"

  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: SessionProvider()) { entry in
      SessionWidgetView(entry: entry)
    }
    .configurationDisplayName("Wicktime")
    .description(WL.lang == "tr" ? "Aktif seans, geri sayım ve 24 saatlik seans barı." : "Active session, countdown and the 24h session bar.")
    .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryCircular, .accessoryInline])
  }
}
