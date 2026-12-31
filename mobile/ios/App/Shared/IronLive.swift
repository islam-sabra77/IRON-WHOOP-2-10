import ActivityKit
import AppIntents
import UserNotifications
import WidgetKit

/// Keeps the timer outside IRON's screens: the Live Activity (Dynamic Island and lock screen), the rest alerts
/// and the timer widget. It runs in the app, also when a button wakes the app in the background.
@MainActor
final class IronLive {
    static let shared = IronLive()
    /// A button outside IRON changed the timer.
    static let changed = Notification.Name("IronLiveChanged")
    private var next: Task<Void, Never>?
    private var onScreen = false

    enum Action: String { case less, more, pause, stop, close }

    // MARK: From IRON's screens

    func set(timer: IronTimer?, scene: IronScene, live: Bool, alerts: Bool, bell: IronBell) async {
        IronStore.timer = timer
        IronStore.scene = scene
        IronStore.live = live
        IronStore.alerts = alerts
        IronStore.bell = bell
        await show()
    }

    /// What IRON's screens take over when they are back: the timer as it is now, or how it was stopped.
    func take() -> (timer: IronTimer?, stopped: IronStore.Stopped?) {
        var timer = IronStore.timer
        timer?.advance()
        defer { IronStore.stopped = nil }
        return (timer, IronStore.stopped)
    }

    /// IRON leaves the screen: from here an alarm may take the place of the last alert. On screen IRON beeps itself.
    func away() async {
        onScreen = false
        if IronStore.bell == .alarm { await setAlerts() }
    }

    func back() {
        onScreen = true
        IronBell.quiet()
    }

    func clear() async {
        IronBell.quiet()
        IronStore.clear()
        await show()
        WidgetCenter.shared.reloadAllTimelines()
    }

    // MARK: From the buttons

    func act(_ action: Action) async {
        if action == .close {
            IronStore.scene.workout = false
            await endAll()
            return
        }
        guard var timer = IronStore.timer else { return await endAll() }
        timer.advance()
        if timer.over() { return await show() } // the last seconds passed while the finger was on its way
        switch action {
        case .less: timer.add(-15)
        case .more: timer.add(15)
        case .pause: timer.togglePause()
        case .stop, .close:
            IronStore.stopped = .init(id: timer.id, ran: timer.ran(), raw: timer.raw)
            IronStore.timer = nil
        }
        if action != .stop { IronStore.timer = timer }
        await setAlerts()
        await show()
        NotificationCenter.default.post(name: Self.changed, object: nil)
    }

    /// A rest started from the widget, with IRON closed or in the background.
    func rest(_ seconds: Double) async {
        let ar = IronStore.scene.ar
        let phase = IronTimer.Phase(l: ar ? "راحة" : "Rest", s: seconds, c: "#2F5BFF", t: ar ? "دورك الآن." : "Your turn.",
                                    b: ar ? "انتهت الراحة. يلا." : "Rest is over. Let’s go.")
        IronStore.stopped = nil
        IronStore.timer = IronTimer(id: "w" + UUID().uuidString, rest: true, phases: [phase], end: Date().timeIntervalSince1970 + seconds)
        IronStore.scene = IronScene(ar: ar)
        await setAlerts()
        await show()
        NotificationCenter.default.post(name: Self.changed, object: nil)
    }

    // MARK: What the phone shows

    /// How many live timers are up: 0 or 1.
    var shown: Int { Activity<IronActivity>.activities.filter { $0.activityState == .active || $0.activityState == .stale }.count }

    private func show() async {
        next?.cancel()
        var timer = IronStore.timer
        timer?.advance()
        let scene = IronStore.scene, over = timer?.over() ?? true
        if IronStore.live, !over || scene.workout, ActivityAuthorizationInfo().areActivitiesEnabled {
            let state = IronActivity.ContentState(timer: over ? nil : timer, scene: scene)
            // at that moment iOS draws the view again by itself, and it says what comes next
            let stale = timer.flatMap { over || $0.paused ? nil : Date(timeIntervalSince1970: $0.end) }
            let content = ActivityContent(state: state, staleDate: stale, relevanceScore: 100)
            let running = Activity<IronActivity>.activities.filter { $0.activityState == .active || $0.activityState == .stale }
            for extra in running.dropFirst() { await extra.end(nil, dismissalPolicy: .immediate) }
            if let activity = running.first {
                await activity.update(content)
            } else {
                _ = try? Activity.request(attributes: IronActivity(), content: content)
            }
        } else {
            await endAll()
        }
        WidgetCenter.shared.reloadTimelines(ofKind: "IronTimer")
        follow(over ? nil : timer)
    }

    /// While the app happens to be awake, each new phase is shown at once. Asleep, the view goes on by itself.
    private func follow(_ timer: IronTimer?) {
        guard let timer, !timer.paused, timer.i < timer.phases.count - 1 else { return }
        next = Task { [weak self] in
            try? await Task.sleep(nanoseconds: UInt64(max(0.05, timer.end - Date().timeIntervalSince1970 + 0.05) * 1_000_000_000))
            guard !Task.isCancelled else { return }
            await self?.show()
        }
    }

    private func endAll() async {
        for activity in Activity<IronActivity>.activities { await activity.end(nil, dismissalPolicy: .immediate) }
    }

    /// The same alerts IronAlerts.swift sets for IRON's screens, moved along with a button.
    private func setAlerts() async {
        let center = UNUserNotificationCenter.current(), ids = (0..<36).map { "timer.\($0)" }
        center.removePendingNotificationRequests(withIdentifiers: ids)
        center.removeDeliveredNotifications(withIdentifiers: ids)
        IronBell.quiet()
        guard IronStore.alerts, let timer = IronStore.timer, !timer.paused, let last = timer.ends.last else { return }
        // one sound for the end: the alarm, or else the alert
        let rings = IronStore.bell == .alarm && !onScreen ? await IronBell.ring(at: Date(timeIntervalSince1970: last), timer.phases.last?.t ?? "IRON") : false
        for (n, at) in timer.ends.prefix(36).enumerated() where !(rings && at == last) {
            let phase = timer.phases[timer.i + n], content = UNMutableNotificationContent()
            content.title = phase.t
            content.body = phase.b
            content.threadIdentifier = "timer"
            IronBell.dress(content)
            let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(0.2, at - Date().timeIntervalSince1970), repeats: false)
            try? await center.add(UNNotificationRequest(identifier: ids[n], content: content, trigger: trigger))
        }
    }
}

// MARK: The buttons. iOS runs them inside the app, without opening it

@available(iOS 17.0, *)
struct IronTimerButton: LiveActivityIntent {
    static let title: LocalizedStringResource = "Change the timer"
    static let isDiscoverable = false
    @Parameter(title: "Action") var action: String

    init() {}
    init(_ action: IronLive.Action) { self.action = action.rawValue }

    func perform() async throws -> some IntentResult {
        if let action = IronLive.Action(rawValue: action) { await IronLive.shared.act(action) }
        return .result()
    }
}

@available(iOS 17.0, *)
struct IronRestButton: LiveActivityIntent {
    static let title: LocalizedStringResource = "Start a rest"
    static let isDiscoverable = false
    @Parameter(title: "Seconds") var seconds: Int

    init() {}
    init(_ seconds: Int) { self.seconds = seconds }

    func perform() async throws -> some IntentResult {
        await IronLive.shared.rest(Double(seconds))
        return .result()
    }
}
