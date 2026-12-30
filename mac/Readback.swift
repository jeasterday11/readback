import Cocoa

final class FilmRoom: NSObject, NSApplicationDelegate {
    private let process = Process()
    private var address: URL?
    private var status: NSStatusItem?
    private var quitting = false
    private let output = Pipe()

    func applicationDidFinishLaunching(_ event: Notification) {
        let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
        item.button?.title = "Readback"
        item.button?.toolTip = "Readback film room"
        let menu = NSMenu()
        let show = NSMenuItem(title: "Open film room", action: #selector(openFilm), keyEquivalent: "o")
        show.target = self
        menu.addItem(show)
        menu.addItem(.separator())
        menu.addItem(withTitle: "Quit Readback", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        item.menu = menu
        status = item
        guard let base = Bundle.main.resourceURL else { fail(); return }
        process.executableURL = base.appendingPathComponent("ReadbackEngine/ReadbackEngine")
        process.arguments = ["--headless"]
        process.standardOutput = output
        process.standardInput = FileHandle.nullDevice
        process.terminationHandler = { [weak self] _ in
            DispatchQueue.main.async { if let self, !self.quitting { self.fail() } }
        }
        do { try process.run() } catch { fail(); return }
        DispatchQueue.global().async { [weak self] in
            guard let self else {return}
            let bytes = self.output.fileHandleForReading.availableData
            let first = String(decoding: bytes, as: UTF8.self).components(separatedBy: "\n").first ?? ""
            let url = URL(string: String(first.split(separator: " ").last ?? ""))
            DispatchQueue.main.async {
                guard let url, url.host == "127.0.0.1", url.scheme == "http", url.port != nil else {
                    self.fail()
                    return
                }
                self.address = url
                self.openFilm()
            }
        }
    }
    @objc private func openFilm() {
        if let address { NSWorkspace.shared.open(address) }
    }
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        openFilm()
        return true
    }
    private func fail() {
        if quitting {return}
        quitting = true
        let alert = NSAlert()
        alert.messageText = "Readback could not start"
        alert.informativeText = "Keep the complete Readback application together. Quit and relaunch it, or use the source launcher."
        alert.runModal()
        NSApp.terminate(nil)
    }
    func applicationWillTerminate(_ notification: Notification) {
        quitting = true
        if process.isRunning { process.terminate() }
    }
}
let app = NSApplication.shared
let room = FilmRoom()
app.setActivationPolicy(.accessory)
app.delegate = room
app.run()
