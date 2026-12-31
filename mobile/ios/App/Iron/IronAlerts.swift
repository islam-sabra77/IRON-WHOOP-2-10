import Foundation
import UserNotifications
import Capacitor

/// Rest-timer alerts and reminders, scheduled on the phone. They work offline and with IRON closed, and nothing
/// about them reaches a server. Each group is replaced as a whole whenever IRON sends a new list.
final class IronAlerts: NSObject, NotificationHandlerProtocol {
    enum Group: String, CaseIterable {
        case timer, rem, test
        /// iOS keeps at most 64 waiting alerts per app, so each group has its share.
        var limit: Int { self == .timer ? 36 : self == .rem ? 24 : 1 }
        var ids: [String] { (0..<limit).map { "\(rawValue).\($0)" } }
    }

    struct Item {
        let at: Date
        let title: String
        let body: String
    }

    private let center = UNUserNotificationCenter.current()

    func status(_ done: @escaping (String) -> Void) {
        center.getNotificationSettings { settings in
            switch settings.authorizationStatus {
            case .authorized, .provisional, .ephemeral: done("granted")
            case .denied: done("denied")
            default: done("prompt")
            }
        }
    }

    /// How many alerts are set and not yet shown.
    func waiting(_ done: @escaping (Int) -> Void) {
        center.getPendingNotificationRequests { done($0.count) }
    }

    func ask(_ done: @escaping (String) -> Void) {
        center.requestAuthorization(options: [.alert, .sound]) { _, _ in self.status(done) }
    }

    func set(_ group: Group, _ items: [Item], _ done: @escaping (Int) -> Void) {
        center.removePendingNotificationRequests(withIdentifiers: group.ids)
        if group == .timer { center.removeDeliveredNotifications(withIdentifiers: group.ids) }
        let due = items.filter { $0.at.timeIntervalSinceNow > 0.2 }.sorted { $0.at < $1.at }.prefix(group.limit)
        let wait = DispatchGroup()
        for (index, item) in due.enumerated() {
            let content = UNMutableNotificationContent()
            content.title = item.title
            content.body = item.body
            if group == .rem { content.sound = .default } else { IronBell.dress(content) }
            content.threadIdentifier = group.rawValue
            let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(0.2, item.at.timeIntervalSinceNow), repeats: false)
            wait.enter()
            center.add(UNNotificationRequest(identifier: "\(group.rawValue).\(index)", content: content, trigger: trigger)) { _ in
                wait.leave()
            }
        }
        wait.notify(queue: .main) { done(due.count) }
    }

    func clear() {
        center.removeAllPendingNotificationRequests()
        center.removeAllDeliveredNotifications()
    }

    // With IRON on screen the rest timer already beeps, so only the other alerts show there.
    func willPresent(notification: UNNotification) -> UNNotificationPresentationOptions {
        notification.request.identifier.hasPrefix(Group.timer.rawValue) ? [] : [.banner, .sound]
    }

    func didReceive(response: UNNotificationResponse) {}
}
