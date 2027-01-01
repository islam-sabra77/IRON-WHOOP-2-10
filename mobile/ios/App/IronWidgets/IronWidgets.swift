import SwiftUI
import WidgetKit

/// IRON outside its own screens. The data comes from the app (Shared/IronTimer.swift); nothing here goes online.
@main
struct IronWidgets: WidgetBundle {
    var body: some Widget {
        TimerWidget()
        TodayWidget()
        ChecksWidget()
        RecoveryWidget()
        LiveTimer()
    }
}
