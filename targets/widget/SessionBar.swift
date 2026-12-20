import SwiftUI

/// 24h bar for the display zone's current day: one lane per session, one for killzones,
/// red/orange ticks for news, grey bands for weekend & holidays, white "now" line.
struct SessionBar: View {
  let snap: Snap
  let now: Date
  var showAxis = true

  private static let order = ["sydney", "tokyo", "london", "newyork"]

  var body: some View {
    Canvas { ctx, size in
      let (d0, d1) = snap.dayBounds(now)
      let span = d1.timeIntervalSince(d0)
      let axisH: CGFloat = showAxis ? 10 : 0
      let plotH = size.height - axisH
      func x(_ t: Double) -> CGFloat {
        CGFloat(max(0, min(1, (t - d0.timeIntervalSince1970) / span))) * size.width
      }
      let sessionIds = Self.order.filter { id in snap.windows.contains { $0.id == id } }
      let lanes = sessionIds.count + 1
      let gap: CGFloat = 2
      let laneH = max(3, (plotH - gap * CGFloat(lanes - 1)) / CGFloat(lanes))
      let r = min(laneH / 2, 4)
      let a = d0.timeIntervalSince1970
      let b = d1.timeIntervalSince1970
      let t = now.timeIntervalSince1970

      for i in 0..<lanes {
        let rect = CGRect(x: 0, y: CGFloat(i) * (laneH + gap), width: size.width, height: laneH)
        ctx.fill(Path(roundedRect: rect, cornerRadius: r), with: .color(snap.th.railC))
      }
      for s in snap.closed where s.e > a && s.s < b {
        ctx.fill(Path(CGRect(x: x(s.s), y: 0, width: x(s.e) - x(s.s), height: plotH)), with: .color(.gray.opacity(0.28)))
      }
      for h in snap.holidays where h.e > a && h.s < b {
        ctx.fill(Path(CGRect(x: x(h.s), y: 0, width: x(h.e) - x(h.s), height: plotH)), with: .color(.gray.opacity(0.22)))
      }
      for (lane, sid) in sessionIds.enumerated() {
        for w in snap.windows where w.id == sid && w.e > a && w.s < b {
          let on = t >= w.s && t < w.e
          let rect = CGRect(x: x(w.s), y: CGFloat(lane) * (laneH + gap), width: max(2, x(w.e) - x(w.s)), height: laneH)
          ctx.fill(Path(roundedRect: rect, cornerRadius: r), with: .color(Color(hex: w.color).opacity(on ? 1 : ((w.hol ?? 0) == 1 ? 0.25 : 0.45))))
        }
      }
      let kzY = CGFloat(sessionIds.count) * (laneH + gap)
      for w in snap.windows where !w.isSession && w.e > a && w.s < b {
        let on = t >= w.s && t < w.e
        let rect = CGRect(x: x(w.s), y: kzY, width: max(2, x(w.e) - x(w.s)), height: laneH)
        ctx.fill(Path(roundedRect: rect, cornerRadius: r), with: .color(Color(hex: w.color).opacity(on ? 1 : 0.5)))
      }
      for n in snap.news where n.t >= a && n.t < b {
        ctx.fill(Path(CGRect(x: x(n.t) - 1, y: 0, width: 2, height: plotH)), with: .color(n.imp == "h" ? Color(hex: "#EF4444") : Color(hex: "#F97316")))
      }
      ctx.fill(Path(CGRect(x: x(t) - 1, y: -1, width: 2, height: plotH + 2)), with: .color(snap.th.nowC))
      if showAxis {
        for hh in [0, 6, 12, 18] {
          guard let d = snap.calendar.date(bySettingHour: hh, minute: 0, second: 0, of: d0) else { continue }
          let label = Text(String(format: "%02d", hh)).font(.system(size: 8, weight: .medium)).foregroundColor(snap.th.subC)
          let xx = x(d.timeIntervalSince1970)
          ctx.draw(label, at: CGPoint(x: min(max(xx, 6), size.width - 6), y: size.height - 4))
        }
      }
    }
  }
}
