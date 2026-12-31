import UIKit
import WebKit
import Capacitor

/// Hosts IRON's screens and adds IRON's own native part, `IronPlugin`.
class IronViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(IronPlugin())
        webView?.allowsBackForwardNavigationGestures = false
        webView?.scrollView.bounces = true
        #if DEBUG
        addTestScripts()
        #endif
    }

    #if DEBUG
    /// Test builds can talk to a test server on this Mac, and can run a test script inside the app.
    private func addTestScripts() {
        let env = ProcessInfo.processInfo.environment
        guard let scripts = webView?.configuration.userContentController else { return }
        // a link can start IRON without the test tool, so what it said is kept for the next start
        let saved = UserDefaults.standard
        for name in ["IRON_API", "IRON_TEST_SCRIPT"] where env[name] != nil { saved.set(env[name], forKey: name) }
        if let api = saved.string(forKey: "IRON_API") {
            scripts.addUserScript(WKUserScript(source: "window.IRON_API=\(Self.quoted(api));", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        if let path = saved.string(forKey: "IRON_TEST_SCRIPT"), let script = try? String(contentsOfFile: path, encoding: .utf8) {
            scripts.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        }
    }

    private static func quoted(_ text: String) -> String {
        let data = (try? JSONEncoder().encode(text)) ?? Data("\"\"".utf8)
        return String(decoding: data, as: UTF8.self)
    }
    #endif
}

/// A coach's invite, or a tap on a widget or the live timer (trainiron://today).
/// Keeps a link that opened the app until the screens are ready to take it. The same tap can be reported twice
/// (at start and again by SwiftUI), so a repeat within a few seconds is dropped.
final class IronLinks {
    static let shared = IronLinks()
    static let opened = Notification.Name("IronLinkOpened")
    private var pending: String?
    private var last: (link: String, at: Date)?

    func open(_ url: URL?) {
        guard let link = url?.absoluteString, url?.host == "trainiron.com" || url?.scheme == "trainiron" else { return }
        if let last, last.link == link, Date().timeIntervalSince(last.at) < 5 { return }
        last = (link, Date())
        pending = link
        NotificationCenter.default.post(name: Self.opened, object: nil)
    }

    func take() -> String? {
        defer { pending = nil }
        return pending
    }
}
