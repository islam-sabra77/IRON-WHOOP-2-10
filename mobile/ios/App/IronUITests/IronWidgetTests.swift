import XCTest

/// The live timer and the widgets, outside IRON: other apps, the Dynamic Island's buttons, the lock screen and the Home Screen.
/// mobile/test/widgets.js does IRON's side and checks what came of each button.
final class IronWidgetTests: IronPhoneTest {
    private let app = XCUIApplication()

    func testTimerOutsideIron() throws {
        continueAfterFailure = true
        let env = ProcessInfo.processInfo.environment
        api = env["IRON_API"] ?? api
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
            if name == "done" { home(); return } // the timer that runs now is looked at again after a restart of the phone (run-sim.sh)
            step(name, number)
            if name != "live-closed" { back() }
            _ = get("/__test/stop?n=\(number)&state=go")
            since = Date()
        }
        XCTFail("the app stopped answering after \(last) stops")
    }

    private func step(_ name: String, _ number: Int) {
        switch name {
        case "live-allow":
            _ = get("/__test/stop?n=\(number)&state=go")
            answer("Allow", picture: "allow", "the phone asks about alerts")
        case "live-rest":
            home(); Thread.sleep(forTimeInterval: 4); picture("island")
            expand(); picture("island-open")
            press("15 seconds more"); press("Pause"); Thread.sleep(forTimeInterval: 2); picture("island-paused"); press("Resume", or: "Pause")
            home()
            lock(); allow(); picture("lock"); unlock()
            let other = XCUIApplication(bundleIdentifier: "com.apple.Preferences")
            other.activate(); Thread.sleep(forTimeInterval: 5); picture("island-over-another-app"); other.terminate()
        case "live-over":
            home(); Thread.sleep(forTimeInterval: 28); picture("over-at-once")
            Thread.sleep(forTimeInterval: 45); picture("over-a-minute"); Thread.sleep(forTimeInterval: 60); picture("over")
            expand(); picture("over-open"); home()
            lock(); picture("over-lock"); unlock()
        case "live-set":
            home(); picture("set"); lock(); picture("set-lock"); unlock()
        case "live-skip":
            home(); expand(); press("Skip rest"); Thread.sleep(forTimeInterval: 2); picture("skipped")
        case "live-alarm-ask":
            _ = get("/__test/stop?n=\(number)&state=go")
            answer("Allow", picture: "alarm-allow", "the phone asks about alarms")
        case "live-alarm":
            home(); Thread.sleep(forTimeInterval: 24); picture("alarm"); note("alarm buttons: " + labels())
            lock(); picture("alarm-lock"); unlock()
        case "live-intervals":
            home(); expand(); picture("intervals-first"); home(); Thread.sleep(forTimeInterval: 30)
            expand(); picture("intervals"); home(); lock(); picture("intervals-lock"); unlock()
        case "live-arabic":
            home(); picture("arabic"); expand(); picture("arabic-open"); home(); lock(); picture("arabic-lock"); unlock()
        case "live-widgets": widgets()
        case "live-closed":
            home(); app.terminate(); Thread.sleep(forTimeInterval: 2); picture("closed")
            expand(); press("15 seconds more"); Thread.sleep(forTimeInterval: 3); picture("closed-plus-15")
            springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.055)).tap() // the live timer itself opens IRON
            if !app.wait(for: .runningForeground, timeout: 20) { note("the tap did not open IRON"); app.activate() }
        default: break
        }
    }

    // MARK: Moves

    private func home() { XCUIDevice.shared.press(.home); Thread.sleep(forTimeInterval: 2.5) }

    private func back() {
        app.activate()
        XCTAssertTrue(app.wait(for: .runningForeground, timeout: 60), "IRON is back on screen")
        Thread.sleep(forTimeInterval: 1)
    }

    private func expand() {
        springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.032)).press(forDuration: 1.3)
        Thread.sleep(forTimeInterval: 1.5)
    }

    /// `or`: right after a change the phone may still know the button by its old name.
    private func press(_ label: String, or old: String? = nil) {
        var button = springboard.buttons[label].firstMatch
        if let old, !button.waitForExistence(timeout: 4) { button = springboard.buttons[old].firstMatch }
        guard button.waitForExistence(timeout: 10) else {
            note("no button \(label): " + springboard.buttons.allElementsBoundByIndex.prefix(30).map(\.label).joined(separator: " | "))
            XCTFail("\(label) is in the island")
            return
        }
        button.tap()
        Thread.sleep(forTimeInterval: 1.2)
    }

    private func lock() {
        XCUIDevice.shared.perform(NSSelectorFromString("pressLockButton")); Thread.sleep(forTimeInterval: 2)
        XCUIDevice.shared.press(.home); Thread.sleep(forTimeInterval: 2.5)
    }

    /// The first Live Activity of an app: iOS asks under it on the lock screen.
    private func allow() {
        let yes = springboard.buttons["Allow"].firstMatch
        guard yes.waitForExistence(timeout: 5) else { return }
        picture("lock-first-time"); yes.tap(); Thread.sleep(forTimeInterval: 2)
    }

    private func unlock() { XCUIDevice.shared.press(.home); Thread.sleep(forTimeInterval: 2) }

    // MARK: Widgets, added as a person adds them

    private func widgets() {
        home()
        for (n, name) in ["timer", "today", "recovery"].enumerated() { add(n, name) }
        home(); picture("home-widgets")
        _ = get("/__test/snap?want=dark"); _ = wait(20) { self.get("/__test/snap").isEmpty }
        Thread.sleep(forTimeInterval: 3); picture("home-widgets-dark")
        _ = get("/__test/snap?want=light"); _ = wait(20) { self.get("/__test/snap").isEmpty }
        press("1:30"); Thread.sleep(forTimeInterval: 2); picture("home-widgets-running")
    }

    private func add(_ kind: Int, _ name: String) {
        springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.72)).press(forDuration: 2)
        let edit = springboard.buttons["Edit"].firstMatch
        if edit.waitForExistence(timeout: 8) { edit.tap() }
        let more = springboard.buttons["Add Widget"].firstMatch
        guard more.waitForExistence(timeout: 8) else { note("no Add Widget: " + labels()); picture("no-add-widget"); home(); return }
        more.tap()
        let search = springboard.searchFields.firstMatch
        if search.waitForExistence(timeout: 10) { search.tap(); search.typeText("IRON") }
        Thread.sleep(forTimeInterval: 2)
        let iron = springboard.cells.containing(NSPredicate(format: "label CONTAINS 'IRON'")).firstMatch
        let row = iron.waitForExistence(timeout: 8) ? iron : springboard.staticTexts["IRON"].firstMatch
        guard row.exists else { note("no IRON in the list: " + labels()); picture("no-iron-in-list"); home(); return }
        row.tap(); Thread.sleep(forTimeInterval: 3)
        // two sizes of each kind on the Home Screen, one page after the other
        for _ in 0..<(kind * 2) { springboard.swipeLeft(velocity: .fast); Thread.sleep(forTimeInterval: 1) }
        picture("list-\(name)")
        springboard.swipeLeft(velocity: .fast); Thread.sleep(forTimeInterval: 1); picture("list-\(name)-wide")
        if name == "recovery" { springboard.swipeRight(velocity: .fast); Thread.sleep(forTimeInterval: 1) }
        let put = springboard.buttons.matching(NSPredicate(format: "label CONTAINS 'Add Widget'")).allElementsBoundByIndex.last
        put?.tap(); Thread.sleep(forTimeInterval: 2.5)
        let done = springboard.buttons["Done"].firstMatch
        if done.waitForExistence(timeout: 4) { done.tap() } else { home() }
        Thread.sleep(forTimeInterval: 1.5)
    }

    private func labels() -> String {
        springboard.buttons.allElementsBoundByIndex.prefix(40).map(\.label).joined(separator: " | ")
    }
}
