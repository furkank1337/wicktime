import ActivityKit
import SwiftUI
import WidgetKit

private struct LiveTimer: View {
  let target: Date
  var body: some View {
    // ClosedRange traps if lower > upper, so clamp once the target has passed.
    let now = Date()
    Text(timerInterval: now...max(now, target), countsDown: true)
      .monospacedDigit()
  }
}

struct SessionLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: SessionActivityAttributes.self) { context in
      let s = context.state
      let th = WL.theme
      HStack(spacing: 12) {
        RoundedRectangle(cornerRadius: 3).fill(Color(hex: s.color)).frame(width: 6)
        VStack(alignment: .leading, spacing: 2) {
          Text(s.title).font(.headline).foregroundStyle(th.textC)
          Text(context.isStale ? WL.t("started") : s.subtitle).font(.subheadline).foregroundStyle(th.subC)
        }
        Spacer()
        if !context.isStale {
          LiveTimer(target: s.target)
            .font(.system(size: 28, weight: .bold, design: .rounded))
            .foregroundStyle(th.accentC)
            .frame(maxWidth: 120, alignment: .trailing)
        }
      }
      .padding(16)
      .activityBackgroundTint(th.bgC)
      .activitySystemActionForegroundColor(th.textC)
    } dynamicIsland: { context in
      let s = context.state
      return DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          Label(s.title, systemImage: s.kind == "news" ? "newspaper.fill" : "clock.fill")
            .font(.headline)
            .foregroundStyle(Color(hex: s.color))
            .lineLimit(1)
        }
        DynamicIslandExpandedRegion(.trailing) {
          if !context.isStale {
            LiveTimer(target: s.target).font(.title3.weight(.bold)).foregroundStyle(WL.theme.accentC)
          }
        }
        DynamicIslandExpandedRegion(.bottom) {
          Text(context.isStale ? WL.t("started") : s.subtitle).font(.subheadline).foregroundStyle(.secondary)
        }
      } compactLeading: {
        Circle().fill(Color(hex: s.color)).frame(width: 10, height: 10)
      } compactTrailing: {
        if context.isStale {
          Image(systemName: "checkmark")
        } else {
          LiveTimer(target: s.target).frame(maxWidth: 56).font(.caption.weight(.semibold))
        }
      } minimal: {
        Image(systemName: "timer").foregroundStyle(Color(hex: s.color))
      }
      .widgetURL(URL(string: "wicktime://today"))
      .keylineTint(Color(hex: s.color))
    }
  }
}
