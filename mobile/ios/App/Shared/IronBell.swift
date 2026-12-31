import ActivityKit
import AlarmKit
import SwiftUI
import UserNotifications

/// The sound at the end of a rest, once per rest. "iron" is an alert with IRON's own sound: it passes a Focus, but
/// Silent mode mutes it. "alarm" is Apple's alarm (iOS 26): it rings in Silent mode and Focus until it is stopped.
/// The Live Activity itself never makes a sound.
enum IronBell: String {
    case iron, alarm, off

    static let file = "iron-go.wav" // made by mobile/make-sound.py
    private static let rest = UUID(uuidString: "1A0D1E57-0001-4000-8000-000000000001")!
    static let test = UUID(uuidString: "1A0D1E57-0002-4000-8000-000000000002")!

    /// Gives an alert the chosen sound.
    static func dress(_ content: UNMutableNotificationContent) {
        content.sound = IronStore.bell == .off ? nil : UNNotificationSound(named: UNNotificationSoundName(file))
        content.interruptionLevel = .timeSensitive
    }

    /// When the last alarm was set for, for the tests: Apple's alarm can't ring on a simulated iPhone.
    @MainActor private(set) static var due: Date?
    /// How that went, step by step, for the tests too.
    @MainActor static var story = ""

    static var canRing: Bool { if #available(iOS 26.0, *) { true } else { false } }

    /// Asks once; iOS remembers the answer.
    static func ask() async -> Bool {
        guard #available(iOS 26.0, *) else { return false }
        return (try? await AlarmManager.shared.requestAuthorization()) == .authorized
    }

    /// Sets the alarm. False when the phone can't or may not: then the ordinary alert stays.
    static func ring(at date: Date, _ title: String, id: UUID = rest) async -> Bool {
        guard #available(iOS 26.0, *) else { return false }
        let allowed = AlarmManager.shared.authorizationState
        await MainActor.run { story += " allowed \(allowed)" }
        guard allowed == .authorized, date.timeIntervalSinceNow > 0.5 else { return false }
        quiet(id: id)
        let ar = IronStore.scene.ar
        let stop = AlarmButton(text: LocalizedStringResource(stringLiteral: ar ? "تم" : "Stop"), textColor: .white, systemImageName: "checkmark")
        let look = AlarmPresentation(alert: .init(title: LocalizedStringResource(stringLiteral: title), stopButton: stop))
        let attributes = AlarmAttributes<IronAlarm>(presentation: look, metadata: IronAlarm(), tintColor: .orange)
        var sound = AlertConfiguration.AlertSound.default // iOS 26.0 can't play an app's own
        if #available(iOS 26.1, *) { sound = .named(file) }
        // Apple's alarm service sometimes says no the first time, when the phone is busy
        for wait in [0.3, 1, 0] where date.timeIntervalSinceNow > 0.5 {
            do {
                _ = try await AlarmManager.shared.schedule(id: id, configuration: .alarm(schedule: .fixed(date), attributes: attributes, sound: sound))
                await MainActor.run { due = date; story += " set" }
                return true
            } catch {
                await MainActor.run { story += " \(error)" }
                try? await Task.sleep(for: .seconds(wait))
            }
        }
        await MainActor.run { due = nil }
        return false
    }

    /// Takes the alarm back, also while it rings.
    static func quiet(id: UUID = rest) {
        guard #available(iOS 26.0, *) else { return }
        try? AlarmManager.shared.stop(id: id)
        try? AlarmManager.shared.cancel(id: id)
    }

    /// Whether an alarm can be set at all. Without it Apple's alarm service, which keeps the screen waiting, is never asked.
    @MainActor static var mayWait: Bool { IronStore.bell == .alarm || due != nil }

    static var waiting: Int {
        guard #available(iOS 26.0, *) else { return 0 }
        return (try? AlarmManager.shared.alarms.count) ?? 0
    }
}

@available(iOS 26.0, *)
struct IronAlarm: AlarmMetadata {}
