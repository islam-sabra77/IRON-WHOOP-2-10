import UIKit
import WebKit
import Capacitor

/// Hosts IRON's screens and adds IRON's own native part, `IronPlugin`.
class IronViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(IronPlugin())
        webView?.allowsBackForwardNavigationGestures = false
        webView?.scrollView.bounces = true
    }

    override func webViewConfiguration(for instanceConfiguration: InstanceConfiguration) -> WKWebViewConfiguration {
        let configuration = super.webViewConfiguration(for: instanceConfiguration)
        #if DEBUG
        // Test builds can talk to a test server on this Mac, and can run a test script inside the app.
        let env = ProcessInfo.processInfo.environment
        var source = ""
        if let api = env["IRON_API"] { source += "window.IRON_API=\(Self.quoted(api));" }
        if let path = env["IRON_TEST_SCRIPT"], let script = try? String(contentsOfFile: path, encoding: .utf8) {
            configuration.userContentController.addUserScript(
                WKUserScript(source: script, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        }
        if !source.isEmpty {
            configuration.userContentController.addUserScript(
                WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        #endif
        return configuration
    }

    #if DEBUG
    private static func quoted(_ text: String) -> String {
        let data = (try? JSONEncoder().encode(text)) ?? Data("\"\"".utf8)
        return String(decoding: data, as: UTF8.self)
    }
    #endif
}

/// Keeps a link that opened the app until the screens are ready to take it.
final class IronLinks {
    static let shared = IronLinks()
    static let opened = Notification.Name("IronLinkOpened")
    private var pending: String?

    func open(_ url: URL?) {
        guard let url, url.host == "trainiron.com" else { return }
        pending = url.absoluteString
        NotificationCenter.default.post(name: Self.opened, object: nil)
    }

    func take() -> String? {
        defer { pending = nil }
        return pending
    }
}
