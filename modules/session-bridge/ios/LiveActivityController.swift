import ActivityKit
import Foundation

/// Must stay byte-for-byte identical (name + fields) with targets/widget/SessionActivityAttributes.swift –
/// ActivityKit matches the app's request with the widget's ActivityConfiguration by this type.
struct SessionActivityAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    var title: String
    var subtitle: String
    var target: Date
    var color: String
    var kind: String
  }

  var name: String
}

private struct LivePayload: Decodable {
  let title: String
  let subtitle: String
  let target: Double
  let color: String
  let kind: String
}

enum LiveActivityController {
  static var supported: Bool {
    if #available(iOS 16.2, *) { return ActivityAuthorizationInfo().areActivitiesEnabled }
    return false
  }

  /// Ends previous activities and starts one counting down to payload.target.
  static func start(json: String) async throws -> String? {
    guard #available(iOS 16.2, *) else { return nil }
    guard ActivityAuthorizationInfo().areActivitiesEnabled else { return nil }
    let p = try JSONDecoder().decode(LivePayload.self, from: Data(json.utf8))
    let target = Date(timeIntervalSince1970: p.target / 1000)
    guard target > Date() else { return nil }
    let state = SessionActivityAttributes.ContentState(title: p.title, subtitle: p.subtitle, target: target, color: p.color, kind: p.kind)

    // Same target already showing → just update.
    for a in Activity<SessionActivityAttributes>.activities {
      if a.content.state.target == target && a.content.state.title == p.title {
        await a.update(ActivityContent(state: state, staleDate: target.addingTimeInterval(120)))
        return a.id
      }
    }
    await endAll()
    let activity = try Activity.request(
      attributes: SessionActivityAttributes(name: "wicktime"),
      content: ActivityContent(state: state, staleDate: target.addingTimeInterval(120)),
      pushType: nil
    )
    return activity.id
  }

  static func endAll() async {
    guard #available(iOS 16.2, *) else { return }
    for a in Activity<SessionActivityAttributes>.activities {
      await a.end(nil, dismissalPolicy: .immediate)
    }
  }
}
