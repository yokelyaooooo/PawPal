import AppKit
import CoreGraphics
import CoreAudio

// Garden drag notifications and requested snapshots share a line-oriented pipe.
let outputLock = NSLock()
func emit(_ name: String) {
    outputLock.lock()
    defer { outputLock.unlock() }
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

// During motion only enumerate visible windows. Check the full list if
// anything disappears so minimizing a window never triggers a petal shower.
func gardenWindows() {
    let args = CommandLine.arguments
    guard args.count >= 3, let parent = Int(args[2]) else { return }
    var known = Set<String>()
    var visible = Set<String>()
    while let command = readLine() {
        autoreleasepool {
            let fast = command == "motion"
            let options: CGWindowListOption = fast ? [.optionOnScreenOnly, .excludeDesktopElements] : [.optionAll, .excludeDesktopElements]
            guard let list = CGWindowListCopyWindowInfo(options,
                                                       kCGNullWindowID) as? [[String: Any]] else { return }
            var windows = [String]()
            var alive = fast ? known : Set<String>()
            var shown = Set<String>()
            for entry in list {
                guard let pid = entry[kCGWindowOwnerPID as String] as? Int, pid != parent,
                      let number = entry[kCGWindowNumber as String] as? Int else { continue }
                let id = "\(pid)-\(number)"
                if !fast && known.contains(id) { alive.insert(id) }
                guard entry[kCGWindowLayer as String] as? Int == 0,
                      entry[kCGWindowIsOnscreen as String] as? Bool == true,
                      (entry[kCGWindowAlpha as String] as? Double ?? 1) > 0,
                      let bounds = entry[kCGWindowBounds as String] as? [String: Any],
                      let x = bounds["X"] as? Double, let y = bounds["Y"] as? Double,
                      let width = bounds["Width"] as? Double, width >= 128,
                      let height = bounds["Height"] as? Double, height >= 82 else { continue }
                alive.insert(id)
                shown.insert(id)
                // Numeric fields only. Quartz already reports global display
                // points, including fractional origins on scaled displays.
                windows.append("{\"id\":\"\(id)\",\"x\":\(x),\"y\":\(y),\"width\":\(width),\"height\":\(height)}")
            }
            if fast && !visible.isSubset(of: shown),
               let all = CGWindowListCopyWindowInfo([.optionAll, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] {
                alive = shown
                for entry in all {
                    guard let pid = entry[kCGWindowOwnerPID as String] as? Int,
                          let number = entry[kCGWindowNumber as String] as? Int else { continue }
                    let id = "\(pid)-\(number)"
                    if known.contains(id) { alive.insert(id) }
                }
            }
            visible = shown
            known = alive
            let ids = alive.sorted().map { "\"\($0)\"" }.joined(separator: ",")
            emit("{\"windows\":[\(windows.joined(separator: ","))],\"alive\":[\(ids)]}")
        }
    }
}
let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
if CommandLine.arguments.contains("--garden") {
    if !CommandLine.arguments.contains("--watch") { gardenWindows(); exit(0) }
    // A drag can start after a long press or while pet tracking is paused.
    // No pointer coordinates are sent. The window server is the authority.
    var lastDrag = -Double.infinity
    let dragMonitor = NSEvent.addGlobalMonitorForEvents(matching: [.leftMouseDragged, .leftMouseUp]) { event in
        if event.type == .leftMouseUp {
            if lastDrag.isFinite { emit("settle") }
            lastDrag = -Double.infinity
        } else if event.timestamp - lastDrag >= 0.065 {
            lastDrag = event.timestamp
            emit("drag")
        }
    }
    DispatchQueue.global(qos: .userInteractive).async { gardenWindows(); exit(0) }
    withExtendedLifetime(dragMonitor) { app.run() }
    exit(0)
}
var pressed = false
var lastScroll = -Double.infinity
func releaseMouse() {
    if pressed { pressed = false; emit("up") }
}
let monitor = NSEvent.addGlobalMonitorForEvents(matching:
        [.leftMouseDown, .leftMouseUp, .rightMouseDown, .otherMouseDown, .scrollWheel]) { event in
    switch event.type {
    case .leftMouseDown: pressed = true; emit("left")
    case .leftMouseUp: releaseMouse()
    case .rightMouseDown: emit("right")
    case .otherMouseDown where event.buttonNumber == 2: emit("middle")
    case .scrollWheel where event.momentumPhase.isEmpty && (event.scrollingDeltaY != 0 || event.scrollingDeltaX != 0) && event.timestamp - lastScroll > 0.08:
        lastScroll = event.timestamp
        emit("wheel")
    default: break
    }
}
guard monitor != nil else {exit(2)}
// No global key monitor. The renderer only gets a fixed activity signal.
let typingEnabled = CommandLine.arguments.contains("--typing")
if typingEnabled {
    var pulse = TypingPulse()
    func checkActivity() {
        let count = CGEventSource.counterForEventType(.combinedSessionState, eventType: .keyDown)
        let age = CGEventSource.secondsSinceLastEventType(.combinedSessionState, eventType: .keyDown)
        if pulse.sample(count: count, age: age, now: ProcessInfo.processInfo.systemUptime) {
            if pressed && NSEvent.pressedMouseButtons & 1 == 0 { releaseMouse() }
            emit("typing")
        }
    }
    checkActivity()
    let activity = Timer(timeInterval: 0.036, repeats: true) { _ in checkActivity() }
    activity.tolerance = 0.004
    RunLoop.main.add(activity, forMode: .common)
}
let timer = Timer(timeInterval: 0.28, repeats: true) { _ in
    if pressed && NSEvent.pressedMouseButtons & 1 == 0 { releaseMouse() }
    pollVolume()
}
RunLoop.main.add(timer, forMode: .common)
DispatchQueue.global().async {
    _ = FileHandle.standardInput.readDataToEndOfFile()
    exit(0)
}
emit("ready")
app.run()
