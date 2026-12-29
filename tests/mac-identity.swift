import Foundation
import ImageIO

let appURL = URL(fileURLWithPath: CommandLine.arguments[1])
let bundle = Bundle(url: appURL)!
let displayed = FileManager.default.displayName(atPath: appURL.path)
print("Finder: \(displayed)")
precondition(displayed == "PawPal" || displayed == "PawPal.app")
precondition(bundle.bundleIdentifier == "com.pawpal.cursor")
for key in ["CFBundleName", "CFBundleDisplayName", "CFBundleExecutable"] {
    let value = bundle.object(forInfoDictionaryKey: key) as? String
    print("\(key) = \(value ?? "missing")")
    precondition(value == "PawPal")
}

// dmgbuild combines the standard and Retina artwork in one hidden TIFF.
let url = URL(fileURLWithPath: CommandLine.arguments[2])
let source = CGImageSourceCreateWithURL(url as CFURL, nil)!
let sizes = (0..<CGImageSourceGetCount(source)).map { i -> String in
    let frame = CGImageSourceCreateImageAtIndex(source, i, nil)!
    return "\(frame.width)x\(frame.height)"
}
precondition(Set(sizes) == ["700x492", "1400x984"], "Unexpected artwork sizes: \(sizes)")
