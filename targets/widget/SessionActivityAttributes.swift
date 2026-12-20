import ActivityKit
import Foundation

/// Must stay identical (name + fields) with modules/session-bridge/ios/LiveActivityController.swift.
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
