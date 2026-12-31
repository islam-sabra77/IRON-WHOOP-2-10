import AppIntents
import SwiftUI
import WidgetKit

struct TimerEntry: TimelineEntry {
    let date: Date
    var timer: IronTimer?
    var scene = IronScene()
}

struct TimerProvider: TimelineProvider {
    func placeholder(in context: Context) -> TimerEntry { TimerEntry(date: .now) }
    func getSnapshot(in context: Context, completion: @escaping (TimerEntry) -> Void) { completion(entries()[0]) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<TimerEntry>) -> Void) {
        completion(Timeline(entries: entries(), policy: .never)) // IRON and the buttons ask for a new one
    }

    /// Now, then each moment a phase ends, up to the end of the timer.
    private func entries() -> [TimerEntry] {
        let now = Date(), scene = IronStore.scene
        guard var timer = IronStore.timer else { return [TimerEntry(date: now, scene: scene)] }
        timer.advance(now.timeIntervalSince1970)
        guard !timer.over(now.timeIntervalSince1970) else { return [TimerEntry(date: now, scene: scene)] }
        var out = [TimerEntry(date: now, timer: timer, scene: scene)]
        if timer.paused { return out }
        for at in timer.ends.dropLast().prefix(40) {
            timer.advance(at)
            out.append(TimerEntry(date: Date(timeIntervalSince1970: at), timer: timer, scene: scene))
        }
        out.append(TimerEntry(date: Date(timeIntervalSince1970: timer.ends.last ?? timer.end), scene: scene))
        return out
    }
}

/// Four rests to start with one tap, and the timer itself while one runs.
struct TimerView: View {
    let e: TimerEntry
    @Environment(\.widgetFamily) private var family
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        let look = Look(ar: e.scene.ar)
        Group {
            if let timer = e.timer { running(timer, look) } else { choose(look) }
        }
        .iron(e.scene.ar).widgetURL(LiveTimer.door).card(CardBack())
    }

    private func choose(_ look: Look) -> some View {
        let small = family == .systemSmall
        return VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text(look.t("Rest", "راحة")).font(look.display(26)).foregroundStyle(scheme.ink)
                Spacer()
                Image(systemName: "timer").font(.system(size: 17, weight: .bold)).foregroundStyle(scheme.tone("#2F5BFF"))
            }
            if #available(iOS 17.0, *) {
                let pick = { (s: Int) in
                    Button(intent: IronRestButton(s)) {
                        Text(Double(s).clock).font(Look.clock(22)).monospacedDigit().frame(maxWidth: .infinity, maxHeight: .infinity)
                            .foregroundStyle(scheme.ink).background(scheme.fill, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    }
                    .buttonStyle(.plain)
                }
                if small {
                    VStack(spacing: 8) { HStack(spacing: 8) { pick(60); pick(90) }; HStack(spacing: 8) { pick(120); pick(180) } }
                } else {
                    HStack(spacing: 8) { pick(60); pick(90); pick(120); pick(180) }
                }
            } else {
                Spacer()
                Text(look.t("Start in IRON", "ابدأ في IRON")).font(look.bold(14)).foregroundStyle(scheme.soft)
            }
        }
    }

    private func running(_ t: IronTimer, _ look: Look) -> some View {
        let p = t.phases[t.i], color = scheme.tone(p.c), small = family == .systemSmall
        return VStack(alignment: .leading, spacing: small ? 4 : 8) {
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 0) {
                    Text(t.paused ? look.t("Paused", "متوقف") : p.l).font(look.bold(14)).foregroundStyle(color).lineLimit(1)
                    Group {
                        if t.paused { Text(t.left.clock).monospacedDigit().opacity(0.6) } else { Clock(to: t.end) }
                    }
                    .font(Look.clock(small ? 48 : 46)).foregroundStyle(scheme.ink)
                }
                if !small {
                    Spacer()
                    VStack(alignment: .trailing, spacing: 2) {
                        Text(e.scene.name).font(look.bold(15)).foregroundStyle(scheme.ink).lineLimit(2)
                        Text(e.scene.detail).font(look.text(13)).foregroundStyle(scheme.soft).lineLimit(1)
                    }
                    .multilineTextAlignment(.trailing)
                }
            }
            Spacer(minLength: 0)
            if #available(iOS 17.0, *) {
                HStack(spacing: 8) {
                    if !small { key(.less) { Text(verbatim: "−15").environment(\.layoutDirection, .leftToRight) } }
                    key(.pause) { Image(systemName: t.paused ? "play.fill" : "pause.fill") }
                    if !small { key(.more) { Text(verbatim: "+15").environment(\.layoutDirection, .leftToRight) } }
                    key(.stop, color) { Text(t.rest ? look.t("Skip", "تخطَّ") : look.t("Stop", "إيقاف")) }
                }
                .font(look.bold(14))
            }
        }
    }

    @available(iOS 17.0, *)
    private func key<L: View>(_ action: IronLive.Action, _ color: Color? = nil, @ViewBuilder _ label: () -> L) -> some View {
        Button(intent: IronTimerButton(action)) {
            label().lineLimit(1).minimumScaleFactor(0.7).frame(maxWidth: .infinity).frame(height: 34)
                .foregroundStyle(color == nil ? scheme.ink : scheme == .dark ? .night : .white)
                .background(color ?? scheme.fill, in: Capsule())
        }
        .buttonStyle(.plain)
    }
}

struct TimerWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "IronTimer", provider: TimerProvider()) { TimerView(e: $0) }
            .configurationDisplayName(Text(verbatim: Look.phone("Rest timer", "مؤقت الراحة")))
            .description(Text(verbatim: Look.phone("Start a rest with one tap.", "ابدأ الراحة بلمسة واحدة.")))
            .supportedFamilies([.systemSmall, .systemMedium])
    }
}
