import ActivityKit
import AppIntents
import UserNotifications
import OSLog
import WidgetKit

/// Keeps the timer outside IRON's screens: the Live Activity (Dynamic Island and lock screen), the rest alerts
/// and the timer widget. It runs in the app, also when a button wakes the app in the background.
@MainActor
final class IronLive {
    static let shared = IronLive()
    /// A button outside IRON changed the timer.
    static let changed = Notification.Name("IronLiveChanged")
    private var onScreen = false

    enum Action: String { case less, more, pause, stop, close }

    // MARK: From IRON's screens

    /// `seen`: the last button IRON knows of. If one was pressed since, that one counts, and IRON is told to look again.
    func set(timer: IronTimer?, scene: IronScene, live: Bool, alerts: Bool, bell: IronBell, seen: Int?) async {
        if let seen, seen != IronStore.presses { return tell() }
        IronStore.timer = timer
        IronStore.scene = scene
        IronStore.live = live
        IronStore.alerts = alerts
        IronStore.bell = bell
        await show()
    }

    /// What IRON's screens take over when they are back: the timer as it is now, or how it was stopped.
    func take() -> (timer: IronTimer?, stopped: IronStore.Stopped?, presses: Int) {
        var timer = IronStore.timer
        timer?.advance()
        defer { IronStore.stopped = nil }
        return (timer, IronStore.stopped, IronStore.presses)
    }

    /// IRON leaves the screen: from here an alarm may take the place of the last alert. On screen IRON beeps itself.
    func away() async {
        onScreen = false
        IronBell.story = "left"
        if IronStore.bell == .alarm { await setAlerts(); Self.log.info("alerts set on leaving") }
    }

    func back() {
        onScreen = true
        IronBell.story += " back"
        if IronBell.mayWait { IronBell.quiet() }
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
            await inTurn(.view) { await self.endAll() }
            return
        }
        guard var timer = IronStore.timer else { return await inTurn(.view) { await self.endAll() } }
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
        await pressed()
    }

    /// The timer is changed: IRON hears it at once, then what the eye waits for, then the alerts.
    private func pressed() async {
        IronStore.presses += 1
        Self.log.info("button")
        tell()
        await show()
        Self.log.info("view sent")
        await setAlerts()
        Self.log.info("alerts set")
    }

    private func tell() { NotificationCenter.default.post(name: Self.changed, object: nil) }
    private static let log = Logger(subsystem: "com.trainiron.app", category: "live") // times only, nothing about the person

    /// A rest started from the widget, with IRON closed or in the background.
    func rest(_ seconds: Double) async {
        let ar = IronStore.scene.ar
        let phase = IronTimer.Phase(l: ar ? "راحة" : "Rest", s: seconds, c: "#2F5BFF", t: ar ? "دورك الآن." : "Your turn.",
                                    b: ar ? "انتهت الراحة. يلا." : "Rest is over. Let’s go.")
        IronStore.stopped = nil
        IronStore.timer = IronTimer(id: "w" + UUID().uuidString, rest: true, phases: [phase], end: Date().timeIntervalSince1970 + seconds)
        IronStore.scene = IronScene(ar: ar)
        await pressed()
    }

    // MARK: What the phone shows

    /// How many live timers are up: 0 or 1.
    var shown: Int { Activity<IronActivity>.activities.filter { $0.activityState == .active || $0.activityState == .stale }.count }

    /// The end that the live timer on the phone counts to.
    var end: Double { Activity<IronActivity>.activities.first { $0.activityState == .active || $0.activityState == .stale }?.content.state.parts.last?.b ?? 0 }

    private func show() async { await inTurn(.view) { await self.draw() } }
    private func setAlerts() async { await inTurn(.sound) { await self.planAlerts() } }

    /// One after the other. Each reads the timer when its turn comes, so the last one always leaves the newest timer:
    /// two changes at once could otherwise reach iOS in the wrong order. The sound never waits for a slow view.
    private enum Lane { case view, sound }
    private var turns: [Lane: Task<Void, Never>] = [:]
    private func inTurn(_ lane: Lane, _ work: @escaping @MainActor () async -> Void) async {
        let before = turns[lane]
        let mine = Task { @MainActor in await before?.value; await work() }
        turns[lane] = mine
        await mine.value
    }

    private func draw() async {
        var timer = IronStore.timer
        timer?.advance()
        let scene = IronStore.scene, over = timer?.over() ?? true
        if IronStore.live, !over || scene.workout, ActivityAuthorizationInfo().areActivitiesEnabled {
            let state = IronActivity.ContentState(timer: over ? nil : timer, scene: scene)
            // some time after it iOS draws the view once more by itself (up to two minutes late), and it says "Your turn."
            let stale = timer.flatMap { over || $0.paused ? nil : $0.ends.last.map { Date(timeIntervalSince1970: $0) } }
            let content = ActivityContent(state: state, staleDate: stale, relevanceScore: 100)
            let running = Activity<IronActivity>.activities.filter { $0.activityState == .active || $0.activityState == .stale }
            for extra in running.dropFirst() { await extra.end(nil, dismissalPolicy: .immediate) }
            if let activity = running.first {
                // iOS draws every update anew, so the same view is not sent twice
                let was = activity.content, moved = abs((was.staleDate ?? .distantPast).timeIntervalSince(stale ?? .distantPast)) > 0.5
                if was.state != state || moved { await activity.update(content) }
            } else {
                _ = try? Activity.request(attributes: IronActivity(), content: content)
            }
        } else {
            await endAll()
        }
        let now = OnWidget(timer: IronStore.timer, scene: scene)
        if now != onWidget { onWidget = now; WidgetCenter.shared.reloadTimelines(ofKind: "IronTimer") }
    }

    /// What the timer widget last got.
    private struct OnWidget: Equatable { var timer: IronTimer?, scene: IronScene }
    private var onWidget: OnWidget?

    private func endAll() async {
        for activity in Activity<IronActivity>.activities { await activity.end(nil, dismissalPolicy: .immediate) }
    }

    /// The same alerts IronAlerts.swift sets for IRON's screens, moved along with a button.
    private func planAlerts() async {
        let center = UNUserNotificationCenter.current(), ids = (0..<36).map { "timer.\($0)" }
        center.removePendingNotificationRequests(withIdentifiers: ids)
        center.removeDeliveredNotifications(withIdentifiers: ids)
        if IronBell.mayWait { IronBell.quiet() }
        guard IronStore.alerts, let timer = IronStore.timer, !timer.paused, let last = timer.ends.last else { IronBell.story += " nothing to set"; return }
        for (n, at) in timer.ends.prefix(36).enumerated() {
            let phase = timer.phases[timer.i + n], content = UNMutableNotificationContent()
            content.title = phase.t
            content.body = phase.b
            content.threadIdentifier = "timer"
            IronBell.dress(content)
            let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(0.2, at - Date().timeIntervalSince1970), repeats: false)
            try? await center.add(UNNotificationRequest(identifier: ids[n], content: content, trigger: trigger))
        }
        // one sound for the end. The alarm takes the place of the alert only once it is set: Apple's service can take
        // many seconds on a busy phone, and until then the alert stays
        guard IronStore.bell == .alarm, !onScreen, let title = timer.phases.last?.t else { return }
        guard await IronBell.ring(at: Date(timeIntervalSince1970: last), title) else { return }
        if onScreen { return IronBell.quiet() } // IRON came back meanwhile
        if timer.ends.count <= ids.count { center.removePendingNotificationRequests(withIdentifiers: [ids[timer.ends.count - 1]]) }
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
