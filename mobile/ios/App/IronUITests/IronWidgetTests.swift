import XCTest

/// The live timer and the widgets, outside IRON: other apps, the Dynamic Island's buttons, the lock screen and the Home Screen.
/// mobile/test/widgets.js does IRON's side and checks what came of each button.
final class IronWidgetTests: IronPhoneTest {
    private let app = XCUIApplication()
    private var at = 0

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

    /// Taken by the test itself: the Mac's own tool can need a minute for one, and then shows a later screen.
    override func picture(_ name: String) {
        let file = "/tmp/pictures/" + String(format: "%02d", at) + "-" + name + ".png"
        do { try XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: file)) } catch { super.picture(name) }
    }

    private func step(_ name: String, _ number: Int) {
        at = number
        switch name {
        case "live-allow":
            _ = get("/__test/stop?n=\(number)&state=go")
            answer(["Allow"], picture: "allow", "the phone asks about alerts")
        case "live-rest":
            home(); Thread.sleep(forTimeInterval: 8); picture("island")
            openIsland("15 seconds more"); picture("island-open")
            press("15 seconds more"); press("Pause"); comes("Resume"); picture("island-paused"); press("Resume", or: "Pause")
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
            home(); openIsland("Skip rest"); press("Skip rest"); comes("Close"); picture("skipped")
        case "live-alarm-ask":
            _ = get("/__test/stop?n=\(number)&state=go")
            answer(["Allow"], picture: "alarm-allow", "the phone asks about alarms")
        case "live-alarm":
            home(); Thread.sleep(forTimeInterval: 10)
        case "live-intervals":
            home(); openIsland("Stop"); picture("intervals-first"); home(); Thread.sleep(forTimeInterval: 30)
            expand(); picture("intervals"); home(); lock(); allow(); picture("intervals-lock"); unlock()
        case "live-arabic":
            home(); openIsland("تخطَّ الراحة"); home(); picture("arabic"); expand(); picture("arabic-open"); home(); lock(); allow(); picture("arabic-lock"); unlock()
        case "live-switch-one": home(); openIsland("Skip rest"); picture("switch-one"); home()
        case "live-switch-many": home(); openIsland("Stop"); picture("switch-many"); home()
        case "live-widgets": widgets()
        case "live-checks": checks()
        case "live-checks-done", "live-checks-new-day", "live-checks-nothing", "live-checks-arabic": Thread.sleep(forTimeInterval: 2); both(String(name.dropFirst(5)))
        case "live-closed":
            home(); app.terminate(); Thread.sleep(forTimeInterval: 2); picture("closed")
            openIsland("15 seconds more"); press("15 seconds more"); Thread.sleep(forTimeInterval: 3); picture("closed-plus-15")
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

    /// Opens the island, again and again until it shows `label`: a slow Mac can take a minute to draw a new timer.
    private func openIsland(_ label: String) {
        let from = Date()
        repeat {
            expand()
            for _ in 0..<8 {
                if let button = try? springboard.buttons[label].firstMatch.snapshot(), button.frame.width > 1 {
                    note("the island shows \(label) after \(Int(Date().timeIntervalSince(from))) s"); Thread.sleep(forTimeInterval: 1); return
                }
                Thread.sleep(forTimeInterval: 0.4)
            }
            home()
        } while Date().timeIntervalSince(from) < 150
        note("the island never showed \(label): " + labels()); XCTFail("the island shows \(label)"); expand()
    }

    /// How long the island takes to answer a button.
    private func comes(_ label: String) {
        let from = Date()
        while Date().timeIntervalSince(from) < 60 {
            if let button = try? springboard.buttons[label].firstMatch.snapshot(), button.frame.width > 1 {
                note("\(label) came \(String(format: "%.1f", Date().timeIntervalSince(from) + 1.2)) s after the tap"); return
            }
            Thread.sleep(forTimeInterval: 0.2)
        }
        note("\(label) did not come: " + labels()); XCTFail("the island answers with \(label)")
    }

    /// `or`: right after a change the phone may still know the button by its old name.
    private func press(_ label: String, or old: String? = nil) {
        if let old, !tap(label, 4), tap(old, 4) { Thread.sleep(forTimeInterval: 1.2); return }
        if old == nil, !tap(label, 14) { note("no button \(label): " + labels()); XCTFail("\(label) is on the screen") }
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
        desk()
        for (page, name) in [(8, "recovery"), (3, "today-small"), (2, "timer"), (4, "today")] { add(page, name) }
        _ = tap("Done", 4); desk(); picture("home-widgets")
        icons("Dark"); picture("home-widgets-dark"); icons("Default")
        Thread.sleep(forTimeInterval: 3)
        // the 1:30 button of the wide rest widget. The phone tells where it is inside the widget, not on the screen
        springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.4, dy: 0.448)).tap(); Thread.sleep(forTimeInterval: 12)
        picture("home-widgets-running")
        Thread.sleep(forTimeInterval: 10); picture("widget-and-island"); expand(); Thread.sleep(forTimeInterval: 1); picture("widget-and-island-open"); home()
    }

    /// Today's checks in its three sizes, and the recovery widget on a red day.
    private func checks() {
        desk()
        for (page, name) in [(8, "recovery"), (5, "checks-small"), (6, "checks-medium"), (7, "checks-large")] { add(page, name) }
        _ = tap("Done", 4); both("checks")
        icons("Dark"); both("checks-dark"); icons("Default"); desk()
        // the wide widget under the large one: its first line and its +20 g. Then the third line of the large one
        for (x, y) in [(0.5, 0.598), (0.817, 0.711), (0.3, 0.309)] {
            springboard.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y)).tap(); Thread.sleep(forTimeInterval: 6)
        }
        both("checks-ticked")
    }

    /// The Home Screen's second page (large and wide) and its third (small ones).
    private func both(_ name: String) {
        desk(); picture(name); springboard.swipeLeft(velocity: .fast); Thread.sleep(forTimeInterval: 1.5); picture(name + "-small"); home()
    }

    private func edit() {
        if tap("Edit", 2) { return } // still open after the last widget
        springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.785)).press(forDuration: 2)
        _ = tap("Edit", 8)
    }

    /// Edit, Customize: how the Home Screen shows icons and widgets.
    private func icons(_ look: String) {
        _ = get("/__test/snap?want=\(look == "Dark" ? "dark" : "light")"); _ = wait(20) { self.get("/__test/snap").isEmpty }
        edit()
        if tap("Customize", 8) {
            Thread.sleep(forTimeInterval: 1.5)
            if !tap(look, 6) { note("no \(look): " + labels()) }
            Thread.sleep(forTimeInterval: 1.5); picture("customize-\(look)")
            springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.1)).tap(); Thread.sleep(forTimeInterval: 1)
        } else { note("no Customize: " + labels()); picture("no-customize") }
        desk()
    }

    /// The Home Screen's second page: room for widgets.
    private func desk() { home(); home(); springboard.swipeLeft(velocity: .fast); Thread.sleep(forTimeInterval: 1.5) }

    private func add(_ page: Int, _ name: String) {
        edit()
        guard tap("Add Widget", 8) else { note("no Add Widget: " + labels()); picture("no-add-widget"); home(); return }
        let search = springboard.searchFields.firstMatch
        if search.waitForExistence(timeout: 10) { search.tap(); search.typeText("IRON") }
        Thread.sleep(forTimeInterval: 2)
        let iron = springboard.cells.containing(NSPredicate(format: "label CONTAINS 'IRON'")).firstMatch
        let row = iron.waitForExistence(timeout: 8) ? iron : springboard.staticTexts["IRON"].firstMatch
        guard row.exists else { note("no IRON in the list: " + labels()); picture("no-iron-in-list"); home(); return }
        row.tap(); Thread.sleep(forTimeInterval: 3)
        // one page per widget and size
        for _ in 0..<12 {
            let dots = springboard.pageIndicators.allElementsBoundByIndex.compactMap { try? $0.snapshot().value as? String } // the Home Screen behind it has its own
            guard let at = dots.first(where: { $0.hasSuffix(" 8") }).flatMap({ $0.split(separator: " ").compactMap { Int($0) }.first }) else { note("page dots: \(dots)"); break }
            if at == page { break }
            if at < page { springboard.swipeLeft(velocity: .fast) } else { springboard.swipeRight(velocity: .fast) }
            Thread.sleep(forTimeInterval: 1.2)
        }
        picture("list-\(name)")
        let put = springboard.buttons.matching(NSPredicate(format: "label CONTAINS 'Add Widget'")).allElementsBoundByIndex.last
        put?.tap(); Thread.sleep(forTimeInterval: 2.5)
    }

    // MARK: Looking at the phone's own screens. A picture of them that fails is only tried again, it never stops the test

    /// Taps in the middle of a button once the phone shows it.
    private func tap(_ label: String, _ seconds: TimeInterval) -> Bool {
        let end = Date().addingTimeInterval(seconds)
        var before = CGRect.null
        repeat {
            let button = try? springboard.buttons[label].firstMatch.snapshot()
            defer { before = button?.frame ?? .null }
            if let button, button.frame.width > 1, button.frame == before { // it stands still
                springboard.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: button.frame.midX, dy: button.frame.midY)).tap()
                return true
            }
            Thread.sleep(forTimeInterval: 0.4)
        } while Date() < end
        return false
    }

    private func labels() -> String {
        guard let all = try? springboard.snapshot() else { return "the phone's screen can't be read" }
        var out: [String] = []
        func look(_ e: XCUIElementSnapshot) { if e.elementType == .button { out.append(e.label) }; e.children.forEach(look) }
        look(all)
        return out.prefix(40).joined(separator: " | ")
    }
}
