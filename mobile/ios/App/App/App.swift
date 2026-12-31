import SwiftUI
import Capacitor

@main
struct CapacitorApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var appDelegate

    var body: some Scene {
        WindowGroup {
            CapacitorView()
                .ignoresSafeArea()
                // a trainiron.com link that belongs to the app: a coach's invite. SwiftUI hands it over here
                .onOpenURL { IronLinks.shared.open($0) }
                // and as an activity when it comes from Handoff or a scanned code
                .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                    IronLinks.shared.open(activity.webpageURL)
                }
        }
    }
}
