import AppIntents
import SwiftUI
import WidgetKit

@available(iOS 18.0, *)
struct MuteTodayControl: ControlWidget {
  static let kind = "net.fksec.wicktime.mute-today"

  var body: some ControlWidgetConfiguration {
    StaticControlConfiguration(kind: Self.kind) {
      ControlWidgetButton(action: MuteTodayIntent()) {
        Label(WL.lang == "tr" ? "Bugünü sustur" : "Mute today", systemImage: "bell.slash.fill")
      }
    }
    .displayName("Wicktime: Mute today")
    .description("Silences today's session, killzone and news alarms.")
  }
}

@main
struct SeansWidgetBundle: WidgetBundle {
  var body: some Widget {
    SessionWidget()
    SessionLiveActivity()
    if #available(iOS 18.0, *) {
      MuteTodayControl()
    }
  }
}
