// The still picture of each recreation as it looks at its start (_source/stills/<name>.png → .webp), drawn by WebKit, the engine Safari uses.
// The walk shows these on the phones while he is moving; run it again whenever a recreation's first moment changes.
// stills.swift <address of the page that shows one recreation, ending in ?k=> <folder>
import Cocoa
import WebKit
let base = CommandLine.arguments[1], out = CommandLine.arguments[2]
var jobs = ["trovelo", "dimmly", "rooler", "percha", "solid", "gridborne", "dummo", "takekit"]
NSApplication.shared.setActivationPolicy(.prohibited)
func next() {
  guard !jobs.isEmpty else { exit(0) }
  let k = jobs.removeFirst(), size = k == "dummo" ? NSSize(width: 1512, height: 950) : NSSize(width: 402, height: 874)
  let win = NSWindow(contentRect: NSRect(origin: .zero, size: size), styleMask: .borderless, backing: .buffered, defer: false)
  let web = WKWebView(frame: NSRect(origin: .zero, size: size)); win.contentView = web
  web.load(URLRequest(url: URL(string: base + k)!))
  var n = 0
  Timer.scheduledTimer(withTimeInterval: 0.2, repeats: true) { t in
    n += 1
    guard (web.title ?? "").hasPrefix("LISTO") || n > 60 else { return }
    t.invalidate()
    web.takeSnapshot(with: nil) { img, err in
      if let img = img, let d = img.tiffRepresentation, let r = NSBitmapImageRep(data: d) {
        try! r.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "\(out)/\(k).png")); print(k, web.title ?? "", r.pixelsWide, r.pixelsHigh)
      } else { print(k, "error", err as Any) }
      _ = win; next()
    }
  }
}
next()
RunLoop.main.run()
