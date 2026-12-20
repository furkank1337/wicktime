import AVFoundation
import Foundation

struct CustomSound: Codable {
  let id: String
  let name: String
  let file: String
}

/// Built-in + user-imported alarm sounds.
/// Every playable sound ends up as `<id>.caf` in Library/Sounds so UNNotificationSound(named:) finds it.
enum SoundStore {
  static let builtin: [(id: String, name: String)] = [("chime", "Chime"), ("pulse", "Pulse"), ("rise", "Rise"), ("bell", "Bell")]
  private static var player: AVAudioPlayer?

  static func ensureBuiltinsInstalled() {
    let fm = FileManager.default
    let bundles = [Bundle.main] + Bundle.allBundles + Bundle.allFrameworks
    for s in builtin {
      let dst = SharedStore.soundsDir.appendingPathComponent("\(s.id).caf")
      if fm.fileExists(atPath: dst.path) { continue }
      for b in bundles {
        if let src = b.url(forResource: s.id, withExtension: "caf") {
          try? fm.copyItem(at: src, to: dst)
          break
        }
      }
    }
  }

  static var custom: [CustomSound] {
    get {
      guard let s = SharedStore.get("sounds.custom"), let d = s.data(using: .utf8) else { return [] }
      return (try? JSONDecoder().decode([CustomSound].self, from: d)) ?? []
    }
    set {
      let d = (try? JSONEncoder().encode(newValue)) ?? Data("[]".utf8)
      SharedStore.set("sounds.custom", String(decoding: d, as: UTF8.self))
    }
  }

  static func list() -> [[String: Any]] {
    var out: [[String: Any]] = builtin.map { ["id": $0.id, "name": $0.name, "builtin": true] }
    out.append(["id": "default", "name": SharedStore.get("lang") == "tr" ? "Sistem alarmı" : "System alarm", "builtin": true])
    out += custom.map { ["id": $0.id, "name": $0.name, "builtin": false] }
    return out
  }

  /// File name inside Library/Sounds (or main bundle) for a sound id; nil → system default.
  static func fileName(for id: String) -> String? {
    if id == "default" || id == "none" { return nil }
    if builtin.contains(where: { $0.id == id }) { return "\(id).caf" }
    return custom.first(where: { $0.id == id })?.file
  }

  /// Converts any AVFoundation-readable file (mp3, m4a, wav, aiff, caf…) to 16-bit mono 22.05 kHz CAF,
  /// trimmed to 29 s (UNNotificationSound plays nothing for files longer than 30 s).
  static func importSound(from src: URL, name: String) throws -> [String: Any] {
    let id = "custom_" + UUID().uuidString.replacingOccurrences(of: "-", with: "").prefix(10).lowercased()
    let file = "\(id).caf"
    let dst = SharedStore.soundsDir.appendingPathComponent(file)
    let access = src.startAccessingSecurityScopedResource()
    defer { if access { src.stopAccessingSecurityScopedResource() } }

    let inFile = try AVAudioFile(forReading: src)
    let settings: [String: Any] = [
      AVFormatIDKey: kAudioFormatLinearPCM,
      AVSampleRateKey: 22_050,
      AVNumberOfChannelsKey: 1,
      AVLinearPCMBitDepthKey: 16,
      AVLinearPCMIsFloatKey: false,
      AVLinearPCMIsBigEndianKey: false,
    ]
    let outFile = try AVAudioFile(forWriting: dst, settings: settings, commonFormat: .pcmFormatFloat32, interleaved: false)
    guard let converter = AVAudioConverter(from: inFile.processingFormat, to: outFile.processingFormat),
          let inBuf = AVAudioPCMBuffer(pcmFormat: inFile.processingFormat, frameCapacity: 8192)
    else { throw NSError(domain: "Seans", code: 1, userInfo: [NSLocalizedDescriptionKey: "Could not convert audio"]) }

    final class State { var eof = false }
    let state = State()
    let maxFrames = AVAudioFrameCount(29 * 22_050)
    var written: AVAudioFrameCount = 0
    while written < maxFrames {
      guard let outBuf = AVAudioPCMBuffer(pcmFormat: outFile.processingFormat, frameCapacity: 8192) else { break }
      var err: NSError?
      let status = converter.convert(to: outBuf, error: &err) { _, outStatus in
        if state.eof { outStatus.pointee = .endOfStream; return nil }
        do { try inFile.read(into: inBuf) } catch { state.eof = true; outStatus.pointee = .endOfStream; return nil }
        if inBuf.frameLength == 0 { state.eof = true; outStatus.pointee = .endOfStream; return nil }
        outStatus.pointee = .haveData
        return inBuf
      }
      if let e = err { throw e }
      if outBuf.frameLength > 0 {
        outBuf.frameLength = min(outBuf.frameLength, maxFrames - written)
        try outFile.write(from: outBuf)
        written += outBuf.frameLength
      }
      if status == .endOfStream || status == .error { break }
    }
    if written == 0 {
      try? FileManager.default.removeItem(at: dst)
      throw NSError(domain: "Seans", code: 2, userInfo: [NSLocalizedDescriptionKey: "No audio track in file"])
    }
    var list = custom
    list.append(CustomSound(id: id, name: name, file: file))
    custom = list
    return ["id": id, "name": name, "builtin": false]
  }

  static func delete(id: String) {
    guard let s = custom.first(where: { $0.id == id }) else { return }
    try? FileManager.default.removeItem(at: SharedStore.soundsDir.appendingPathComponent(s.file))
    custom = custom.filter { $0.id != id }
  }

  static func preview(id: String) throws {
    stop()
    try AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: [.duckOthers])
    try AVAudioSession.sharedInstance().setActive(true)
    let url: URL
    if let f = fileName(for: id) {
      url = SharedStore.soundsDir.appendingPathComponent(f)
    } else if let u = Bundle.main.url(forResource: "chime", withExtension: "caf") {
      url = u
    } else { return }
    let p = try AVAudioPlayer(contentsOf: url)
    p.play()
    player = p
    DispatchQueue.main.asyncAfter(deadline: .now() + 6) { if player === p { stop() } }
  }

  static func stop() {
    player?.stop()
    player = nil
    try? AVAudioSession.sharedInstance().setActive(false, options: [.notifyOthersOnDeactivation])
  }
}
