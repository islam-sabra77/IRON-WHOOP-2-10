import XCTest

/// Opens the real app on a simulated iPhone and answers Apple's own dialogs, which only a finger can.
/// mobile/test/sim.js runs inside the app and does what a person would; mobile/test/pictures.mjs takes the pictures.
/// This side never looks into IRON's pages: on a slow Mac that alone can take minutes.
final class IronUITests: IronPhoneTest {
    func testIronAsAPersonUsesIt() throws {
        continueAfterFailure = true // one missed step doesn't hide the rest
        let env = ProcessInfo.processInfo.environment
        api = env["IRON_API"] ?? api
        let app = XCUIApplication()
        app.launchEnvironment["IRON_API"] = api
        app.launchEnvironment["IRON_TEST_SCRIPT"] = env["IRON_TEST_SCRIPT"] ?? ""
        app.launch()

        var last = 0, since = Date()
        while Date().timeIntervalSince(since) < 300 {
            Thread.sleep(forTimeInterval: 0.3)
            guard let data = get("/__test/stop").data(using: .utf8),
                  let stop = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
                  let number = stop["n"] as? Int, let name = stop["name"] as? String else { continue }
            if number != last { last = number; since = Date() }
            guard stop["state"] as? String == "finger" else { continue }
            if name == "done" { return }
            _ = get("/__test/stop?n=\(number)&state=go")
            switch name {
            case "ask-alerts":
                answer(["Allow"], picture: "ask-alerts-dialog", "the phone asks about alerts")
            case "alert-arrives":
                XCTAssertTrue(wait(20) { self.get("/__test/report").contains("the test alert is waiting") }, "the alert is set")
                XCUIDevice.shared.press(.home)
                let banner = springboard.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'IRON test alert'")).firstMatch
                XCTAssertTrue(banner.waitForExistence(timeout: 150), "the alert arrives with IRON in the background")
                picture("alert-arrived")
                app.activate()
                // on a slow Mac iOS refuses the sign-in sheet while IRON is still coming back
                XCTAssertTrue(app.wait(for: .runningForeground, timeout: 60), "IRON comes back")
                Thread.sleep(forTimeInterval: 5)
            case "sign-in-sheet":
                answer(["Continue"], picture: "sign-in-dialog", "the phone asks before opening the sign-in sheet")
            case "photos-no":
                answer(["Don’t Allow", "Don't Allow"], picture: "photos-dialog", "the phone asks about Photos")
            case "photos-yes":
                answer(["Allow", "OK", "Add Photos Only"], picture: "photos-dialog-again", "the phone asks about Photos again")
            case "share":
                // sim.js checks that the sheet opened and was closed; it goes on by itself once it is gone
                Thread.sleep(forTimeInterval: 12)
                picture("share-sheet")
                for attempt in 0..<12 {
                    if attempt % 2 == 0 {
                        point(0.6).press(forDuration: 0.1, thenDragTo: point(0.98))
                    } else {
                        point(0.2).tap()
                    }
                    if wait(6, { !self.get("/__test/stop").contains("\"n\":\(number),") }) { break }
                }
            case "coach-link":
                XCTAssertTrue(tapLink(stop["url"] as? String ?? "", app), "iOS opens an invite in IRON")
            case "coach-link-closed":
                app.terminate()
                XCTAssertTrue(app.wait(for: .notRunning, timeout: 30), "IRON is closed")
                picture("forget-photos") // not a picture: pictures.mjs makes the phone forget the answer about Photos
                XCTAssertTrue(tapLink(stop["url"] as? String ?? "", app), "an invite starts IRON")
            default:
                break
            }
            since = Date()
        }
        XCTFail("the app stopped answering after \(last) stops")
    }
}

/// Apple Health as the recovery source. mobile/test/health.js does IRON's side; here a finger answers Apple's own page.
final class IronHealthTest: IronPhoneTest {
    func testAppleHealth() throws {
        continueAfterFailure = true
        let env = ProcessInfo.processInfo.environment
        api = env["IRON_API"] ?? api
        let app = XCUIApplication()
        app.launchEnvironment["IRON_API"] = api
        app.launchEnvironment["IRON_TEST_SCRIPT"] = env["IRON_TEST_SCRIPT"] ?? ""
        app.launch()

        var last = 0, since = Date()
        while Date().timeIntervalSince(since) < 300 {
            Thread.sleep(forTimeInterval: 0.3)
            guard let data = get("/__test/stop").data(using: .utf8),
                  let stop = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
                  let number = stop["n"] as? Int, let name = stop["name"] as? String else { continue }
            if number != last { last = number; since = Date() }
            guard stop["state"] as? String == "finger" else { continue }
            if name == "done" { return }
            _ = get("/__test/stop?n=\(number)&state=go")
            if name.hasPrefix("health-") {
                if name == "health-no" {
                    XCTAssertNotNil(find(app, ["UIA.Health.AuthSheet.AllCategoryButton"], []), "Apple's page opens")
                    picture("health-page")
                    press(app, ["UIA.Health.DontAllow.Button", "UIA.Health.Cancel.Button"], ["Don’t Allow", "Don't Allow", "عدم السماح"])
                } else {
                    turnOnAll(app)
                    picture(name + "-page")
                    press(app, ["UIA.Health.Allow.Button"], ["Allow"])
                }
            }
            since = Date()
        }
        XCTFail("the app stopped answering after \(last) stops")
    }

    /// Apple shows its page from another process on some versions of iOS and inside the app on others.
    private func find(_ app: XCUIApplication, _ ids: [String], _ labels: [String]) -> XCUIElement? {
        let hosts = [XCUIApplication(bundleIdentifier: "com.apple.HealthPrivacyService"), app]
        let wanted = NSPredicate(format: "identifier IN %@ OR label IN %@", ids, labels)
        let end = Date().addingTimeInterval(200)
        while Date() < end {
            for host in hosts where host.state != .notRunning && host.state != .unknown {
                let it = host.descendants(matching: .any).matching(wanted).firstMatch
                if it.waitForExistence(timeout: 3) { return it }
            }
        }
        print("Apple Health page:", hosts.filter { $0.state != .notRunning && $0.state != .unknown }.map(\.debugDescription).joined(separator: "\n").prefix(6000))
        return nil
    }

    /// a tap while Apple's page is still opening does nothing, so go on until Allow can be tapped
    private func turnOnAll(_ app: XCUIApplication) {
        for _ in 0..<5 {
            guard let all = find(app, ["UIA.Health.AuthSheet.AllCategoryButton"], ["Turn On All"]) else { break }
            all.tap()
            if find(app, ["UIA.Health.Allow.Button"], ["Allow"])?.wait(for: \.isEnabled, toEqual: true, timeout: 12) == true { return }
        }
        XCTFail("Allow can be tapped once everything is on")
    }

    private func press(_ app: XCUIApplication, _ ids: [String], _ labels: [String]) {
        guard let it = find(app, ids, labels) else { return XCTFail("\(labels.first ?? ids[0]) is on Apple's page") }
        it.tap()
        for _ in 0..<5 {
            if it.waitForNonExistence(timeout: 10) { return }
            if it.exists && it.isHittable { it.tap() }
        }
    }
}

/// What the tests share: the test server, pictures, and Apple's own dialogs.
class IronPhoneTest: XCTestCase {
    var api = "http://localhost:8790"
    lazy var springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")

    func answer(_ names: [String], picture name: String, _ what: String) {
        let it = springboard.buttons.matching(NSPredicate(format: "label IN %@", names)).firstMatch
        XCTAssertTrue(it.waitForExistence(timeout: 90), what)
        picture(name)
        // a tap while the dialog is still opening does nothing, so go on until it is gone
        for _ in 0..<8 where it.exists {
            it.tap()
            if it.waitForNonExistence(timeout: 5) { break }
        }
        XCTAssertFalse(it.exists, "\(names[0]) closes the dialog")
    }

    func point(_ y: CGFloat) -> XCUICoordinate {
        springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: y))
    }

    /// pictures.mjs takes it; a picture that doesn't come is only missed
    func picture(_ name: String) {
        _ = get("/__test/snap?want=\(name)")
        _ = wait(55) { self.get("/__test/snap").isEmpty }
    }

    /// As a tap in WhatsApp or Notes: iOS itself picks the app. Just after the install it may not have fetched
    /// trainiron.com's link file yet and picks Safari, so it is tried again.
    func tapLink(_ link: String, _ app: XCUIApplication) -> Bool {
        for attempt in 1...8 {
            XCUIDevice.shared.press(.home)
            Thread.sleep(forTimeInterval: 3)
            XCUIDevice.shared.system.open(URL(string: link)!)
            if app.wait(for: .runningForeground, timeout: 20) {
                note("iOS opened the invite in IRON, try \(attempt)")
                return true
            }
            Thread.sleep(forTimeInterval: 8)
        }
        return false
    }

    func note(_ text: String) {
        _ = get("/__test/note?text=" + (text.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? ""))
    }

    func wait(_ seconds: TimeInterval, _ done: () -> Bool) -> Bool {
        let end = Date().addingTimeInterval(seconds)
        while Date() < end {
            if done() { return true }
            Thread.sleep(forTimeInterval: 0.3)
        }
        return false
    }

    func get(_ path: String) -> String {
        let answered = DispatchSemaphore(value: 0)
        var text = ""
        let task = URLSession.shared.dataTask(with: URL(string: api + path)!) { data, _, _ in
            text = data.flatMap { String(data: $0, encoding: .utf8) } ?? "?"
            answered.signal()
        }
        task.resume()
        if answered.wait(timeout: .now() + 15) == .timedOut { task.cancel(); return "?" }
        return text
    }
}
