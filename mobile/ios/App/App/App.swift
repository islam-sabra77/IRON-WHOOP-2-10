import SwiftUI
import Capacitor

@main
struct CapacitorApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var appDelegate

    var body: some Scene {
        WindowGroup {
            CapacitorView()
                .ignoresSafeArea()
                // a trainiron.com link that belongs to the app: a coach's invite
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                    IronLinks.shared.open(activity.webpageURL)
                }
        }
    }
}
