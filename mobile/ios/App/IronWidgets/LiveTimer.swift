import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

/// What to draw. While IRON sleeps nobody can change this view, so it only holds what stays true by itself: the time to the
/// end, a bar whose pieces fill in their own time, and what comes next. A timer with several phases therefore counts
/// the time left in total, and its alerts call out each phase. `stale` comes when iOS draws once more after the end.
struct Moment {
    enum Kind { case timer, paused, over, set }
    var kind: Kind
    var a = 0.0, b = 0.0
    var left = 0.0, now = 0.0 // paused: to the end of everything, and of the phase that is on
    var label: String
    var color: Color
    var parts: [IronActivity.Part] = []

    init(_ s: IronActivity.ContentState, stale: Bool) {
        let look = Look(ar: s.scene.ar)
        guard !s.parts.isEmpty else {
            self.init(kind: .set, label: s.scene.detail, color: .lit(s.scene.color))
            return
        }
        let first = s.parts[0], last = s.parts[s.parts.count - 1], now = s.parts[min(s.i, s.parts.count - 1)], one = s.parts.count == 1
        if let left = s.left {
            let all = left + (one ? 0 : s.parts.dropFirst(s.i + 1).reduce(0) { $0 + $1.b - $1.a })
            self.init(kind: .paused, a: now.a, b: now.b, left: all, now: left, label: look.t("Paused", "متوقف"), color: .lit(now.c), parts: s.parts)
        } else if stale {
            self.init(kind: .over, label: s.go, color: .iron, parts: s.parts)
        } else {
            self.init(kind: .timer, a: one ? now.a : first.a, b: last.b, label: one ? now.l : look.t("Time left", "الوقت المتبقي"), color: .lit(now.c), parts: s.parts)
        }
    }

    private init(kind: Kind, a: Double = 0, b: Double = 0, left: Double = 0, now: Double = 0, label: String, color: Color, parts: [IronActivity.Part] = []) {
        self.kind = kind; self.a = a; self.b = b; self.left = left; self.now = now; self.label = label; self.color = color; self.parts = parts
    }
}

/// The big time, or the word that takes its place.
struct BigTime: View {
    let m: Moment, look: Look
    var size: CGFloat = 46
    var body: some View {
        switch m.kind {
        case .timer: Clock(to: m.b, from: m.a).font(Look.clock(size)).foregroundStyle(.white)
        case .paused: Text(m.left.clock).font(Look.clock(size)).monospacedDigit().foregroundStyle(.white.opacity(0.6))
        case .over: Text(m.label).font(look.display(size * 0.68)).foregroundStyle(Color.iron).lineLimit(2).minimumScaleFactor(0.6)
        case .set: Image(systemName: "dumbbell.fill").font(.system(size: size * 0.62, weight: .bold)).foregroundStyle(m.color)
        }
    }
}

/// One bar for the whole timer, a piece for each phase. Every piece fills by itself in its own time.
struct Bars: View {
    let m: Moment
    var body: some View {
        if m.kind == .timer || m.kind == .paused {
            GeometryReader { box in
                let parts = m.parts, all = max(1, parts.reduce(0) { $0 + $1.b - $1.a }), gap = parts.count > 12 ? 2.0 : 4.0
                let wide = box.size.width - gap * Double(parts.count - 1)
                HStack(spacing: gap) {
                    ForEach(Array(parts.enumerated()), id: \.offset) { _, p in
                        bar(p).tint(.lit(p.c)).frame(width: max(3, wide * (p.b - p.a) / all))
                    }
                }
            }
            .frame(height: 5)
        }
    }

    @ViewBuilder private func bar(_ p: IronActivity.Part) -> some View {
        let one = m.parts.count == 1
        if m.kind == .paused {
            // the piece that is on ends exactly `now` from the moment it was paused
            let at = m.b - m.now, done = min(1, max(0, (at - p.a) / max(1, p.b - p.a)))
            ProgressView(value: one ? 1 - done : done).progressViewStyle(.linear)
        } else {
            ProgressView(timerInterval: Date(timeIntervalSince1970: p.a)...Date(timeIntervalSince1970: max(p.a + 0.1, p.b)), countsDown: one,
                         label: { EmptyView() }, currentValueLabel: { EmptyView() }).progressViewStyle(.linear)
        }
    }
}

struct Coming: View {
    let s: IronActivity.ContentState, m: Moment, look: Look
    var narrow = false // beside the camera: in Arabic the name gets two lines, and "3 of 3" says enough under it
    private var detail: String { narrow && look.ar ? s.scene.detail.replacingOccurrences(of: "المجموعة ", with: "") : s.scene.detail }
    var body: some View {
        VStack(alignment: .trailing, spacing: 2) {
            if !s.scene.lead.isEmpty, m.kind != .set, !(narrow && look.ar) { Text(s.scene.lead).font(look.bold(12)).foregroundStyle(.white.opacity(0.6)).fixedSize(horizontal: false, vertical: true).padding(.vertical, look.tight) }
            Text(s.scene.name).font(look.name(s.scene.name, 16)).foregroundStyle(.white).lineLimit(Look.arabic(s.scene.name) ? 1 : 2).minimumScaleFactor(0.8).fixedSize(horizontal: false, vertical: true)
            if !detail.isEmpty { Text(detail).font(look.text(13)).foregroundStyle(.white.opacity(0.75)).lineLimit(1).minimumScaleFactor(0.7).fixedSize(horizontal: false, vertical: true).padding(.vertical, look.tight) }
        }
        .multilineTextAlignment(.trailing)
    }
}

@available(iOS 17.0, *)
struct TimerButtons: View {
    let m: Moment, rest: Bool, look: Look
    var body: some View {
        HStack(spacing: 8) {
            if m.kind == .over || m.kind == .set {
                key(.close, look.t("Close", "إغلاق")) { Text(look.t("Close", "إغلاق")) }
            } else {
                key(.less, look.t("15 seconds less", "أقل بـ 15 ثانية")) { Text(verbatim: "−15").environment(\.layoutDirection, .leftToRight) }
                key(.pause, m.kind == .paused ? look.t("Resume", "استئناف") : look.t("Pause", "إيقاف مؤقت")) {
                    Image(systemName: m.kind == .paused ? "play.fill" : "pause.fill")
                }
                key(.more, look.t("15 seconds more", "أكثر بـ 15 ثانية")) { Text(verbatim: "+15").environment(\.layoutDirection, .leftToRight) }
                key(.stop, rest ? look.t("Skip rest", "تخطَّ الراحة") : look.t("Stop", "إيقاف"), m.color) { Text(rest ? look.t("Skip", "تخطَّ") : look.t("Stop", "إيقاف")) }
            }
        }
    }

    private func key<L: View>(_ action: IronLive.Action, _ name: String, _ color: Color? = nil, @ViewBuilder _ label: () -> L) -> some View {
        Button(intent: IronTimerButton(action)) {
            label().font(look.bold(14)).lineLimit(1).minimumScaleFactor(0.7).frame(maxWidth: .infinity).frame(height: 34)
                .foregroundStyle(color == nil ? Color.white : .night)
                .background(color ?? .white.opacity(0.16), in: Capsule())
        }
        .buttonStyle(.plain).accessibilityLabel(name)
    }
}

/// The lock screen, and the banner on iPhones without a Dynamic Island.
struct LiveCard: View {
    let s: IronActivity.ContentState
    let stale: Bool
    var body: some View {
        let m = Moment(s, stale: stale), look = Look(ar: s.scene.ar)
        VStack(spacing: 10) {
            HStack(alignment: .center, spacing: 14) {
                VStack(alignment: .leading, spacing: 0) {
                    if m.kind == .timer || m.kind == .paused { Text(m.label).font(look.bold(13)).foregroundStyle(m.color).lineLimit(1) }
                    BigTime(m: m, look: look).frame(height: m.kind == .over ? 52 : 44)
                }
                .frame(width: 128, alignment: .leading)
                Spacer(minLength: 0)
                Coming(s: s, m: m, look: look)
            }
            Bars(m: m)
            if #available(iOS 17.0, *) { TimerButtons(m: m, rest: s.rest, look: look) }
        }
        .padding(.horizontal, 16).padding(.vertical, 13)
        .iron(s.scene.ar)
    }
}

/// A ring that empties by itself.
struct Ring: View {
    let m: Moment
    var body: some View {
        switch m.kind {
        case .timer:
            ProgressView(timerInterval: Date(timeIntervalSince1970: m.a)...Date(timeIntervalSince1970: max(m.a + 0.1, m.b)), countsDown: true,
                         label: { EmptyView() }, currentValueLabel: { EmptyView() })
                .progressViewStyle(.circular).tint(m.color).frame(width: 22, height: 22)
        case .paused: Image(systemName: "pause.fill").foregroundStyle(m.color)
        case .over: Image(systemName: "bolt.fill").foregroundStyle(Color.iron)
        case .set: Image(systemName: "dumbbell.fill").font(.system(size: 13, weight: .bold)).foregroundStyle(m.color)
        }
    }
}

/// The two sides of the open Dynamic Island.
struct IslandTime: View {
    let s: IronActivity.ContentState, m: Moment, look: Look
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if m.kind == .timer || m.kind == .paused { Text(m.label).font(look.bold(13)).foregroundStyle(m.color).lineLimit(1).fixedSize(horizontal: false, vertical: true).padding(.vertical, look.tight) }
            BigTime(m: m, look: look, size: 42).frame(height: 44)
        }
        .frame(width: 116, alignment: .leading).padding(.leading, 6).iron(s.scene.ar)
    }
}

struct IslandNext: View {
    let s: IronActivity.ContentState, m: Moment, look: Look
    var body: some View { Coming(s: s, m: m, look: look, narrow: true).padding(.trailing, 6).iron(s.scene.ar) }
}

struct LiveTimer: Widget {
    static let door = URL(string: "trainiron://timer")!

    var body: some WidgetConfiguration {
        ActivityConfiguration(for: IronActivity.self) { context in
            LiveCard(s: context.state, stale: context.isStale)
                .activityBackgroundTint(.navy).activitySystemActionForegroundColor(.white)
                .widgetURL(Self.door)
        } dynamicIsland: { context in
            let s = context.state, m = Moment(s, stale: context.isStale), look = Look(ar: s.scene.ar)
            // the island's sides follow the phone's language, what is on them follows IRON's
            let flip = s.scene.ar != Look.phoneFlips
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading, priority: flip ? 0 : 1) {
                    if flip { IslandNext(s: s, m: m, look: look) } else { IslandTime(s: s, m: m, look: look) }
                }
                DynamicIslandExpandedRegion(.trailing, priority: flip ? 1 : 0) {
                    if flip { IslandTime(s: s, m: m, look: look) } else { IslandNext(s: s, m: m, look: look) }
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(spacing: 10) {
                        Bars(m: m)
                        if #available(iOS 17.0, *) { TimerButtons(m: m, rest: s.rest, look: look) }
                    }
                    .padding(.top, 6).iron(s.scene.ar)
                }
            } compactLeading: {
                Ring(m: m)
            } compactTrailing: {
                Group {
                    switch m.kind {
                    case .timer: Clock(to: m.b, from: m.a).frame(maxWidth: m.b - m.a >= 600 ? 50 : 40).multilineTextAlignment(.center)
                    case .paused: Text(m.left.clock).monospacedDigit()
                    case .over: Text(look.t("Go", "يلا")).font(look.bold(15))
                    case .set: Text(s.scene.count).monospacedDigit()
                    }
                }
                .font(Look.clock(17)).foregroundStyle(m.color).iron(s.scene.ar)
            } minimal: {
                Ring(m: m)
            }
            .keylineTint(m.color).widgetURL(Self.door)
        }
    }
}
