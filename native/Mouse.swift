import AppKit
import CoreGraphics
import CoreAudio

// Global mouse events only. A separate process keeps the Electron app's events global here too.
func emit(_ name: String) {
    print(name)
    fflush(stdout)
}

func property<T>(_ device: AudioObjectID, _ key: AudioObjectPropertySelector,
                 _ scope: AudioObjectPropertyScope, _ defaultValue: T) -> T? {
    var address = AudioObjectPropertyAddress(mSelector: key, mScope: scope, mElement: 0)
    var size = UInt32(MemoryLayout<T>.size)
    var value = defaultValue
    let status = withUnsafeMutablePointer(to: &value) {
        AudioObjectGetPropertyData(device, &address, 0, nil, &size, $0)
    }
    return status == noErr ? value : nil
}

var oldVolume: Int?
func pollVolume() {
    guard let output = property(AudioObjectID(kAudioObjectSystemObject),
            kAudioHardwarePropertyDefaultOutputDevice, kAudioObjectPropertyScopeGlobal, UInt32(0))
            else { return }
    let scope = kAudioDevicePropertyScopeOutput
    let volume = property(output, kAudioDevicePropertyVolumeScalar, scope, Float32(0))
    let mute = property(output, kAudioDevicePropertyMute, scope, UInt32(0))
    let now = Int(((volume ?? 0)*100).rounded()) + Int(mute ?? 0)*200
    if let last = oldVolume, last != now { emit("volume") }
    oldVolume = now
}

// Window metadata only. macOS may redact titles. In that case the application
// rule still works, and no permission to record the screen is requested.
func gardenWindows() {
    let args = CommandLine.arguments
    guard args.count >= 3, let parent = Int(args[2]) else { return }
    var known = Set<String>()
    while readLine() != nil {
        autoreleasepool {
            guard let list = CGWindowListCopyWindowInfo([.optionAll, .excludeDesktopElements],
                                                       kCGNullWindowID) as? [[String: Any]] else { return }
            var windows = [[String: Any]]()
            var alive = Set<String>()
            for entry in list {
                guard let pid = entry[kCGWindowOwnerPID as String] as? Int, pid != parent,
                      let number = entry[kCGWindowNumber as String] as? Int else { continue }
                let id = "\(pid)-\(number)"
                if known.contains(id) { alive.insert(id) }
                guard entry[kCGWindowLayer as String] as? Int == 0,
                      entry[kCGWindowIsOnscreen as String] as? Bool == true,
                      (entry[kCGWindowAlpha as String] as? Double ?? 1) > 0,
                      let appName = entry[kCGWindowOwnerName as String] as? String,
                      !["Window Server", "Dock", "WindowManager"].contains(appName),
                      let bounds = entry[kCGWindowBounds as String] as? [String: Any],
                      let x = bounds["X"] as? Double, let y = bounds["Y"] as? Double,
                      let width = bounds["Width"] as? Double, width >= 128,
                      let height = bounds["Height"] as? Double, height >= 82 else { continue }
                let pdf = (entry[kCGWindowName as String] as? String)?.localizedCaseInsensitiveContains(".pdf") ?? false
                alive.insert(id)
                windows.append(["id":id, "app":appName, "pdf":pdf, "x":x, "y":y, "width":width, "height":height])
            }
            known = alive
            let snapshot: [String:Any] = ["windows": windows, "alive": Array(alive)]
            if let data = try? JSONSerialization.data(withJSONObject:snapshot),
               let text = String(data:data,encoding:.utf8) { emit(text) }
        }
    }
}
if CommandLine.arguments.contains("--garden") {
    gardenWindows()
    exit(0)
}
let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let monitor = NSEvent.addGlobalMonitorForEvents(matching:
        [.leftMouseDown, .leftMouseUp, .rightMouseDown, .otherMouseDown, .scrollWheel]) { event in
    switch event.type {
    case .leftMouseDown: emit("left")
    case .leftMouseUp: emit("up")
    case .rightMouseDown: emit("right")
    case .otherMouseDown where event.buttonNumber == 2: emit("middle")
    case .scrollWheel: emit("wheel")
    default: break
    }
}
guard monitor != nil else {exit(2)}
// Query the elapsed time only. A global key monitor is never installed.
let typingEnabled = CommandLine.arguments.contains("--typing")
var lastActivity = ProcessInfo.processInfo.systemUptime
if typingEnabled {
    _ = Timer.scheduledTimer(withTimeInterval: 0.10, repeats: true) { _ in
        let age = CGEventSource.secondsSinceLastEventType(.combinedSessionState, eventType: .keyDown)
        let latest = ProcessInfo.processInfo.systemUptime - age
        if age > 0 && age < 0.25 && latest > lastActivity + 0.015 {
            lastActivity = latest
            emit("typing")
        }
    }
}
let timer = Timer.scheduledTimer(withTimeInterval: 0.28, repeats: true) { _ in pollVolume() }
DispatchQueue.global().async {
    _ = FileHandle.standardInput.readDataToEndOfFile()
    exit(0)
}
emit("ready")
app.run()
