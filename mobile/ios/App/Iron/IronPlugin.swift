import UIKit
import Capacitor
import AuthenticationServices
import SafariServices
import UserNotifications
import Photos
import ActivityKit
import WidgetKit

/// What IRON's screens ask of the phone. The other side of this is js/00-native.js.
@objc(IronPlugin)
public class IronPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "IronPlugin"
    public let jsName = "IronNative"
    public let pluginMethods: [CAPPluginMethod] = {
        var methods: [CAPPluginMethod] = [
            CAPPluginMethod(name: "request", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "alertsStatus", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "alertsAsk", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "alertsSet", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "alertsClear", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "signIn", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "passkeyCreate", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "passkeyGet", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "haptic", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "awake", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "theme", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "share", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "photoSave", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "open", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "phoneSettings", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "scan", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "takeLink", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "liveSet", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "liveTake", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "alarmAsk", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "widgetsSet", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "widgetsTake", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "healthStatus", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "healthAsk", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "healthSleep", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "healthHeart", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "healthKeep", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "healthKept", returnType: CAPPluginReturnPromise),
            CAPPluginMethod(name: "healthForget", returnType: CAPPluginReturnPromise)
        ]
        #if DEBUG
        methods.append(CAPPluginMethod(name: "healthSeed", returnType: CAPPluginReturnPromise))
        #endif
        return methods
    }()

    private let alerts = IronAlerts()
    private var session: ASWebAuthenticationSession?
    private var passkey: IronPasskey?
    private var scanner: AnyObject?
    private lazy var http: URLSession = {
        let configuration = URLSessionConfiguration.ephemeral // no cookies, no cache on disk
        configuration.waitsForConnectivity = false
        return URLSession(configuration: configuration)
    }()

    override public func load() {
        bridge?.notificationRouter.localNotificationHandler = alerts
        NotificationCenter.default.addObserver(forName: IronLinks.opened, object: nil, queue: .main) { [weak self] _ in
            self?.bridge?.triggerWindowJSEvent(eventName: "ironlink")
        }
        NotificationCenter.default.addObserver(forName: IronLive.changed, object: nil, queue: .main) { [weak self] _ in
            self?.bridge?.triggerWindowJSEvent(eventName: "ironlive")
        }
        NotificationCenter.default.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { _ in
            let task = UIApplication.shared.beginBackgroundTask()
            Task { @MainActor in
                await IronLive.shared.away()
                UIApplication.shared.endBackgroundTask(task)
            }
        }
        NotificationCenter.default.addObserver(forName: UIApplication.willEnterForegroundNotification, object: nil, queue: .main) { _ in
            Task { @MainActor in IronLive.shared.back() }
        }
        Task { @MainActor in if UIApplication.shared.applicationState != .background { IronLive.shared.back() } }
    }

    // MARK: IRON's server

    /// Only IRON's own server, and in test builds a server on this machine.
    private func isIron(_ url: URL) -> Bool {
        if url.scheme == "https" && url.host == "trainiron.com" { return true }
        #if DEBUG
        if url.host == "localhost" || url.host == "127.0.0.1" { return true }
        #endif
        return false
    }

    @objc func request(_ call: CAPPluginCall) {
        guard let text = call.getString("url"), let url = URL(string: text), isIron(url) else {
            call.reject("address not allowed", "BAD_ADDRESS")
            return
        }
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 150)
        request.httpMethod = call.getString("method") ?? "GET"
        for (name, value) in call.getObject("headers") ?? [:] {
            if let value = value as? String { request.setValue(value, forHTTPHeaderField: name) }
        }
        if let body = call.getString("body") { request.httpBody = Data(body.utf8) }
        DispatchQueue.main.async {
            // a backup or a saved change finishes even when the app is closed right after
            var background = UIBackgroundTaskIdentifier.invalid
            let done = {
                if background != .invalid { UIApplication.shared.endBackgroundTask(background) }
                background = .invalid
            }
            background = UIApplication.shared.beginBackgroundTask(expirationHandler: done)
            self.http.dataTask(with: request) { data, response, error in
                defer { DispatchQueue.main.async(execute: done) }
                guard let response = response as? HTTPURLResponse else {
                    call.reject(error?.localizedDescription ?? "no answer", "NETWORK")
                    return
                }
                var headers = JSObject()
                for (name, value) in response.allHeaderFields {
                    if let name = name as? String, let value = value as? String { headers[name.lowercased()] = value }
                }
                call.resolve([
                    "status": response.statusCode,
                    "headers": headers,
                    "body": String(decoding: data ?? Data(), as: UTF8.self)
                ])
            }.resume()
        }
    }

    // MARK: Alerts, set on the phone itself

    @objc func alertsStatus(_ call: CAPPluginCall) {
        alerts.status { state in
            self.alerts.waiting { call.resolve(["state": state, "waiting": $0]) }
        }
    }

    @objc func alertsAsk(_ call: CAPPluginCall) {
        alerts.ask { call.resolve(["state": $0]) }
    }

    @objc func alertsSet(_ call: CAPPluginCall) {
        guard let group = IronAlerts.Group(rawValue: call.getString("group") ?? "") else {
            call.reject("unknown group")
            return
        }
        let items: [IronAlerts.Item] = (call.getArray("items") ?? []).compactMap { value in
            guard let item = value as? JSObject, let at = (item["at"] as? NSNumber)?.doubleValue else { return nil }
            return IronAlerts.Item(at: Date(timeIntervalSince1970: at / 1000),
                                   title: item["title"] as? String ?? "IRON", body: item["body"] as? String ?? "")
        }
        guard group == .test, IronStore.bell == .alarm, let item = items.first else {
            alerts.set(group, items) { call.resolve(["count": $0]) }
            return
        }
        Task {
            if await IronBell.ring(at: item.at, item.title, id: IronBell.test) { return call.resolve(["count": 1]) }
            alerts.set(group, items) { call.resolve(["count": $0]) }
        }
    }

    @objc func alertsClear(_ call: CAPPluginCall) {
        alerts.clear()
        IronHealth.forget()
        Task { @MainActor in
            await IronLive.shared.clear() // the same moment empties the widgets and ends the live timer
            call.resolve()
        }
    }

    // MARK: Live timer and widgets (Shared/ and IronWidgets/)

    /// One part of what js/48-live.js sent, as JSON text.
    private func part<T: Decodable>(_ call: CAPPluginCall, _ name: String, _ type: T.Type) -> T? {
        call.getString(name).flatMap { try? JSONDecoder().decode(type, from: Data($0.utf8)) }
    }

    @objc func liveSet(_ call: CAPPluginCall) {
        let timer = part(call, "timer", IronTimer.self), scene = part(call, "scene", IronScene.self) ?? IronScene()
        let live = call.getBool("live") ?? true, on = call.getBool("alerts") ?? false
        let bell = IronBell(rawValue: call.getString("bell") ?? "") ?? .iron
        Task { @MainActor in
            await IronLive.shared.set(timer: timer, scene: scene, live: live, alerts: on, bell: bell, seen: call.getInt("seen"))
            call.resolve(["shown": IronLive.shared.shown, "end": IronLive.shared.end * 1000, "allowed": ActivityAuthorizationInfo().areActivitiesEnabled, "alarm": IronBell.canRing])
        }
    }

    /// Asks for Apple's alarms, for a rest that also rings in Silent mode.
    @objc func alarmAsk(_ call: CAPPluginCall) {
        Task { @MainActor in
            let state = await IronBell.ask() ? "granted" : "denied"
            let waiting = await IronBell.waiting()
            call.resolve(["state": state, "due": (IronBell.due?.timeIntervalSince1970 ?? 0) * 1000, "waiting": waiting, "story": IronBell.story])
        }
    }

    @objc func liveTake(_ call: CAPPluginCall) {
        Task { @MainActor in
            let now = IronLive.shared.take()
            var out: JSObject = ["presses": now.presses]
            if let data = now.timer.flatMap({ try? JSONEncoder().encode($0) }) { out["timer"] = String(decoding: data, as: UTF8.self) }
            if let data = now.stopped.flatMap({ try? JSONEncoder().encode($0) }) { out["stopped"] = String(decoding: data, as: UTF8.self) }
            call.resolve(out)
        }
    }

    @objc func widgetsSet(_ call: CAPPluginCall) {
        IronStore.board = part(call, "board", IronBoard.self)
        IronStore.forget(ticks: Set(call.getArray("taken", String.self) ?? []))
        for kind in ["IronToday", "IronRecovery", "IronChecks"] { WidgetCenter.shared.reloadTimelines(ofKind: kind) }
        call.resolve()
    }

    /// What was ticked on widgets. It stays here until IRON says with widgetsSet that it has saved it.
    @objc func widgetsTake(_ call: CAPPluginCall) {
        call.resolve(["ticks": IronStore.ticks.map { ["id": $0.id, "d": $0.d, "k": $0.k, "i": $0.i, "on": $0.on] as JSObject } as JSArray])
    }

    // MARK: Apple Health (IronHealth.swift)

    private func health(_ call: CAPPluginCall, _ work: @escaping () async throws -> [String: Any]) {
        guard IronHealth.available else {
            call.reject("no Apple Health", "UNAVAILABLE")
            return
        }
        Task {
            do { call.resolve(try await work()) } catch { call.reject(error.localizedDescription, "HEALTH\((error as NSError).code)") }
        }
    }

    @objc func healthStatus(_ call: CAPPluginCall) {
        guard IronHealth.available else { return call.resolve(["available": false]) }
        Task {
            // just after the phone starts, Health may not answer yet: "unsure" then, never a guess
            do { call.resolve(["available": true, "ask": try await IronHealth.mustAsk()]) } catch {
                call.resolve(["available": true, "unsure": true, "why": "\((error as NSError).code) \(error.localizedDescription)"])
            }
        }
    }

    /// Apple's own page with the switches. Whatever the person picks, IRON only learns that it was closed.
    @objc func healthAsk(_ call: CAPPluginCall) {
        health(call) {
            try await IronHealth.ask()
            return [:]
        }
    }

    @objc func healthSleep(_ call: CAPPluginCall) {
        let days = call.getInt("days") ?? 30
        health(call) { ["sleep": try await IronHealth.nights(days: days)] }
    }

    /// HRV readings and the average heart rate of each night asked for, in the same order.
    @objc func healthHeart(_ call: CAPPluginCall) {
        let windows = numbers(call.getArray("windows")).filter { $0.count == 2 }
        health(call) {
            var out: [[String: Any]] = []
            for window in windows {
                let night = try await IronHealth.night(from: Date(timeIntervalSince1970: window[0] / 1000), to: Date(timeIntervalSince1970: window[1] / 1000))
                out.append(["hrv": night.hrv, "hr": night.heart ?? 0])
            }
            return ["nights": out]
        }
    }

    @objc func healthKeep(_ call: CAPPluginCall) {
        do {
            try IronHealth.keep(call.getString("text") ?? "{}")
            call.resolve()
        } catch { call.reject("not kept", "FILE") }
    }

    @objc func healthKept(_ call: CAPPluginCall) {
        call.resolve(["text": IronHealth.kept ?? "{}"])
    }

    @objc func healthForget(_ call: CAPPluginCall) {
        IronHealth.forget()
        call.resolve()
    }

    #if DEBUG
    @objc func healthSeed(_ call: CAPPluginCall) {
        let nights = numbers(call.getArray("nights"))
        health(call) {
            try await IronHealth.unseed()
            try await IronHealth.seed(nights)
            return [:]
        }
    }
    #endif

    private func numbers(_ list: JSArray?) -> [[Double]] {
        (list ?? []).compactMap { ($0 as? JSArray)?.compactMap { ($0 as? NSNumber)?.doubleValue } }
    }

    // MARK: WHOOP and Oura sign-in

    @objc func signIn(_ call: CAPPluginCall) {
        guard let text = call.getString("url"), let url = URL(string: text), isIron(url),
              let scheme = call.getString("scheme") else {
            call.reject("address not allowed", "BAD_ADDRESS")
            return
        }
        DispatchQueue.main.async {
            let session = ASWebAuthenticationSession(url: url, callbackURLScheme: scheme) { [weak self] back, _ in
                self?.session = nil
                if let back { call.resolve(["url": back.absoluteString]) } else { call.reject("closed", "CANCELED") }
            }
            session.presentationContextProvider = self
            self.session = session
            if !session.start() {
                self.session = nil
                call.reject("could not open", "UNAVAILABLE")
            }
        }
    }

    // MARK: Passkeys

    @objc func passkeyCreate(_ call: CAPPluginCall) { runPasskey(call, creating: true) }
    @objc func passkeyGet(_ call: CAPPluginCall) { runPasskey(call, creating: false) }

    private func runPasskey(_ call: CAPPluginCall, creating: Bool) {
        guard let rp = call.getString("rpId"), let challenge = Data(base64url: call.getString("challenge")) else {
            call.reject("bad request")
            return
        }
        let salt = Data(base64Encoded: call.getString("salt") ?? "")
        let user = Data(base64url: call.getString("userId"))
        DispatchQueue.main.async {
            let passkey = IronPasskey(window: self.bridge?.viewController?.view.window) { [weak self] result in
                self?.passkey = nil
                switch result {
                case .success(let answer): call.resolve(answer)
                case .failure(let error):
                    let closed = (error as? ASAuthorizationError)?.code == .canceled
                    call.reject(error.localizedDescription, closed ? "CANCELED" : "PASSKEY")
                }
            }
            self.passkey = passkey
            if creating {
                passkey.create(rp: rp, challenge: challenge, user: user ?? Data(),
                               name: call.getString("userName") ?? "IRON", salt: salt)
            } else {
                passkey.get(rp: rp, challenge: challenge, salt: salt)
            }
        }
    }

    // MARK: Small things

    @objc func haptic(_ call: CAPPluginCall) {
        let kind = call.getString("kind")
        DispatchQueue.main.async {
            switch kind {
            case "success": UINotificationFeedbackGenerator().notificationOccurred(.success)
            case "medium": UIImpactFeedbackGenerator(style: .medium).impactOccurred()
            default: UIImpactFeedbackGenerator(style: .light).impactOccurred()
            }
            call.resolve()
        }
    }

    @objc func awake(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? false
        DispatchQueue.main.async {
            UIApplication.shared.isIdleTimerDisabled = on
            call.resolve()
        }
    }

    /// IRON's own light or dark choice also applies to the phone's sheets and the status bar.
    @objc func theme(_ call: CAPPluginCall) {
        let mode = call.getString("mode"), bar = call.getString("bar")
        DispatchQueue.main.async {
            let style: UIUserInterfaceStyle = mode == "dark" ? .dark : mode == "light" ? .light : .unspecified
            let controller = self.bridge?.viewController as? CAPBridgeViewController
            controller?.view.window?.overrideUserInterfaceStyle = style
            controller?.setStatusBarStyle(bar == "light" ? .lightContent : .default)
            call.resolve()
        }
    }

    @objc func share(_ call: CAPPluginCall) {
        var items: [Any] = []
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent("share-" + UUID().uuidString)
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        for case let file as JSObject in call.getArray("files") ?? [] {
            guard let data = Data(base64Encoded: file["data"] as? String ?? "") else { continue }
            let name = ((file["name"] as? String ?? "iron") as NSString).lastPathComponent
            let url = folder.appendingPathComponent(name)
            if (try? data.write(to: url)) != nil { items.append(url) }
        }
        if let text = call.getString("text"), !text.isEmpty { items.append(text) }
        if let link = call.getString("url"), let url = URL(string: link), !link.isEmpty { items.append(url) }
        guard !items.isEmpty else {
            call.reject("nothing to share")
            return
        }
        DispatchQueue.main.async {
            let sheet = UIActivityViewController(activityItems: items, applicationActivities: nil)
            sheet.completionWithItemsHandler = { _, done, _, _ in
                try? FileManager.default.removeItem(at: folder)
                call.resolve(["done": done])
            }
            self.present(sheet)
        }
    }

    /// Puts a picture in Photos. IRON may only add: it never sees what is there. iOS asks the person the first time.
    @objc func photoSave(_ call: CAPPluginCall) {
        guard let data = Data(base64Encoded: call.getString("data") ?? ""), UIImage(data: data) != nil else {
            call.reject("not a picture")
            return
        }
        let name = ((call.getString("name") ?? "iron.png") as NSString).lastPathComponent
        PHPhotoLibrary.requestAuthorization(for: .addOnly) { state in
            guard state == .authorized || state == .limited else {
                call.resolve(["state": "denied"])
                return
            }
            PHPhotoLibrary.shared().performChanges({
                let options = PHAssetResourceCreationOptions()
                options.originalFilename = name
                PHAssetCreationRequest.forAsset().addResource(with: .photo, data: data, options: options)
            }, completionHandler: { done, error in
                if done {
                    call.resolve(["state": "saved"])
                } else {
                    call.reject(error?.localizedDescription ?? "not saved", "PHOTOS")
                }
            })
        }
    }

    /// IRON's own pages open inside the app; everything else (YouTube, mail) opens where it belongs.
    @objc func open(_ call: CAPPluginCall) {
        guard let text = call.getString("url"), let url = URL(string: text),
              ["https", "http", "mailto", "tel"].contains(url.scheme ?? "") else {
            call.reject("address not allowed", "BAD_ADDRESS")
            return
        }
        DispatchQueue.main.async {
            if self.isIron(url) {
                self.present(SFSafariViewController(url: url))
            } else {
                UIApplication.shared.open(url)
            }
            call.resolve()
        }
    }

    /// IRON's page in the phone's Settings: the alerts part, or with page "app" the one with its permissions.
    @objc func phoneSettings(_ call: CAPPluginCall) {
        let page = call.getString("page") == "app" ? UIApplication.openSettingsURLString : UIApplication.openNotificationSettingsURLString
        DispatchQueue.main.async {
            if let url = URL(string: page) { UIApplication.shared.open(url) }
            call.resolve()
        }
    }

    @objc func scan(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard IronScanner.available else {
                call.reject("no scanner", "UNAVAILABLE")
                return
            }
            let scanner = IronScanner { [weak self] code in
                self?.scanner = nil
                call.resolve(code.map { ["code": $0] } ?? [:])
            }
            self.scanner = scanner
            self.present(scanner.controller)
        }
    }

    @objc func takeLink(_ call: CAPPluginCall) {
        DispatchQueue.main.async { call.resolve(["url": IronLinks.shared.take() ?? ""]) }
    }

    private func present(_ controller: UIViewController) {
        var top = bridge?.viewController
        while let next = top?.presentedViewController { top = next }
        top?.present(controller, animated: true)
    }
}

extension IronPlugin: ASWebAuthenticationPresentationContextProviding {
    public func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        bridge?.viewController?.view.window ?? ASPresentationAnchor()
    }
}

extension Data {
    /// base64url, as passkey requests use it
    init?(base64url text: String?) {
        guard var s = text else { return nil }
        s = s.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        s += String(repeating: "=", count: (4 - s.count % 4) % 4)
        self.init(base64Encoded: s)
    }

    var base64url: String {
        base64EncodedString().replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    }
}
