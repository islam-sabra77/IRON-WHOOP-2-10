import XCTest

/// Drives the real app on a simulated iPhone. mobile/test/sim.js runs inside the app and does what a person would;
/// this side takes a picture at each stop and answers Apple's own dialogs, which only a finger can.
final class IronUITests: XCTestCase {
    func testIronAsAPersonUsesIt() throws {
        continueAfterFailure = true // one missed step doesn't hide the rest
        let env = ProcessInfo.processInfo.environment
        let app = XCUIApplication(), springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        app.launchEnvironment["IRON_API"] = env["IRON_API"] ?? "http://localhost:8790"
        app.launchEnvironment["IRON_TEST_SCRIPT"] = env["IRON_TEST_SCRIPT"] ?? ""
        app.launch()

        let stop = app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH 'SIM:'")).firstMatch
        for index in 1...60 {
            if !stop.waitForExistence(timeout: index == 1 ? 300 : 180) {
                picture("99-stuck")
                XCTFail("the app stopped answering after \(index - 1) stops\n" + String(app.debugDescription.prefix(5000)))
                return
            }
            let name = String(stop.label.dropFirst(4))
            picture(String(format: "%02d-%@", index, name))
            if name == "body" {
                Thread.sleep(forTimeInterval: 6)
                picture("\(index)-body-later")
            }
            stop.tap()
            switch name {
            case "ask-alerts":
                let allow = springboard.buttons["Allow"]
                XCTAssertTrue(allow.waitForExistence(timeout: 20), "the phone asks about alerts")
                picture("\(index)-ask-alerts-dialog")
                if allow.exists { allow.tap() }
            case "alert-arrives":
                Thread.sleep(forTimeInterval: 2) // the alert is set right after the tap
                XCUIDevice.shared.press(.home)
                let banner = springboard.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS 'IRON test alert'")).firstMatch
                XCTAssertTrue(banner.waitForExistence(timeout: 150), "the alert arrives with IRON in the background")
                picture("\(index)-alert-arrived")
                app.activate()
            case "sign-in-sheet":
                let go = springboard.buttons["Continue"]
                XCTAssertTrue(go.waitForExistence(timeout: 60), "the phone asks before opening the sign-in sheet")
                picture("\(index)-sign-in-dialog")
                if go.exists { go.tap() }
            case "share":
                let close = app.buttons["Close"].firstMatch
                let sheet = app.otherElements["ActivityListView"].firstMatch
                XCTAssertTrue(sheet.waitForExistence(timeout: 20) || close.waitForExistence(timeout: 5), "the share sheet opens")
                picture("\(index)-share-sheet")
                // a swipe while the sheet is still opening does nothing, so go on until it is gone
                for attempt in 1...6 where sheet.exists || close.exists {
                    Thread.sleep(forTimeInterval: 2)
                    if close.exists && close.isHittable {
                        close.tap()
                    } else if attempt % 2 == 1 {
                        app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.6))
                            .press(forDuration: 0.1, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.98)))
                    } else {
                        app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.2)).tap()
                    }
                    _ = sheet.waitForNonExistence(timeout: 10)
                }
                XCTAssertFalse(sheet.exists, "the share sheet closes")
            case "done":
                return
            default:
                break
            }
        }
        XCTFail("too many stops")
    }

    private func picture(_ name: String) {
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }
}
