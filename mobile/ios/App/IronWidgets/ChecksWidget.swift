import AppIntents
import SwiftUI
import WidgetKit

/// Today's checks from IRON's Home: how much of the day is done, and the list itself to tick.
struct ChecksEntry: TimelineEntry {
    let date: Date
    var ar: Bool
    var checks: IronBoard.Checks? // none before IRON has written some
}

struct ChecksProvider: TimelineProvider {
    func placeholder(in context: Context) -> ChecksEntry { entry(.now, .sample, []) }
    func getSnapshot(in context: Context, completion: @escaping (ChecksEntry) -> Void) {
        completion(entry(.now, IronStore.board ?? (context.isPreview ? .sample : nil), IronStore.ticks))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<ChecksEntry>) -> Void) {
        let board = IronStore.board, ticks = IronStore.ticks, calendar = Calendar.current, start = calendar.startOfDay(for: .now)
        // now, and every midnight that IRON has already planned: a new day starts open
        let nights = (1..<8).compactMap { calendar.date(byAdding: .day, value: $0, to: start) }
        completion(Timeline(entries: ([.now] + nights).map { entry($0, board, ticks) }, policy: .atEnd))
    }

    private func entry(_ date: Date, _ board: IronBoard?, _ ticks: [IronTick]) -> ChecksEntry {
        let day = BoardEntry.day.string(from: date)
        return ChecksEntry(date: date, ar: board?.ar ?? IronStore.scene.ar, checks: board?.chk?.first { $0.d == day }?.with(ticks))
    }
}

/// A tick on the widget. It waits in IronStore until IRON is opened.
@available(iOS 17.0, *)
struct IronCheckButton: AppIntent {
    static let title: LocalizedStringResource = "Tick one of today's checks"
    static let isDiscoverable = false
    @Parameter(title: "Day") var day: String
    @Parameter(title: "Kind") var kind: String
    @Parameter(title: "Item") var item: String
    @Parameter(title: "Done") var on: Bool

    init() {}
    init(day: String, kind: String, item: String, on: Bool) {
        self.day = day
        self.kind = kind
        self.item = item
        self.on = on
    }

    func perform() async throws -> some IntentResult {
        IronStore.tick(day: day, kind: kind, item: item, on: on)
        WidgetCenter.shared.reloadTimelines(ofKind: ChecksWidget.kind) // every size that is on the Home Screen
        return .result()
    }
}

/// One line of the list, with IRON's own box.
private struct CheckLine: View {
    let item: IronBoard.Checks.Item, on: Bool, look: Look, slot: Bool
    @Environment(\.colorScheme) private var scheme
    var body: some View {
        HStack(spacing: 9) {
            ZStack {
                let box = RoundedRectangle(cornerRadius: 6, style: .continuous)
                if on {
                    box.fill(Color.good)
                    Image(systemName: "checkmark").font(.system(size: 11, weight: .black)).foregroundStyle(.white)
                } else {
                    box.strokeBorder(scheme == .dark ? Color(hex: "#4A4F96") : Color(hex: "#C3CAF0"), lineWidth: 2)
                }
            }
            .frame(width: 21, height: 21).widgetAccentable()
            HStack(alignment: .firstTextBaseline, spacing: 5) {
                Text(verbatim: item.n).font(look.name(item.n, 14)).foregroundStyle(scheme.ink.opacity(on ? 0.6 : 1)).layoutPriority(1)
                Text(verbatim: item.s).font(look.text(12)).foregroundStyle(scheme.soft)
            }
            .lineLimit(1)
            Spacer(minLength: 0)
            if slot, !item.w.isEmpty { Text(verbatim: item.w).font(look.bold(11)).foregroundStyle(scheme.soft).lineLimit(1).fixedSize() }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity).contentShape(Rectangle()).privacySensitive()
        .accessibilityElement(children: .combine)
    }
}

/// iOS draws both states ahead of time, so the box fills at the touch.
private struct CheckStyle: ToggleStyle {
    let item: IronBoard.Checks.Item, look: Look, slot: Bool
    func makeBody(configuration: Configuration) -> some View { CheckLine(item: item, on: configuration.isOn, look: look, slot: slot) }
}

struct ChecksView: View {
    let e: ChecksEntry
    @Environment(\.widgetFamily) private var family
    @Environment(\.colorScheme) private var scheme
    private static let teal = "#00B39A"

    var body: some View {
        let look = Look(ar: e.ar)
        Group {
            if family == .accessoryCircular {
                lock
            } else if let c = e.checks {
                Group {
                    switch family {
                    case .systemMedium: medium(c, look)
                    case .systemLarge: large(c, look)
                    default: small(c, look)
                    }
                }
                .card(CardBack())
            } else {
                VStack(spacing: 8) {
                    title(look)
                    ShareRing(share: 0, text: "–", color: .good, size: 72)
                    Text(look.t("Open IRON", "افتح IRON")).font(look.bold(13)).foregroundStyle(scheme.ink)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity).card(CardBack())
            }
        }
        .iron(look.ar).widgetURL(URL(string: "trainiron://checks"))
    }

    private func title(_ look: Look) -> some View {
        Text(look.t("Today's checks", "مهام اليوم")).font(look.bold(13)).foregroundStyle(scheme.soft).lineLimit(1).minimumScaleFactor(0.8)
    }

    private func ring(_ c: IronBoard.Checks, _ size: CGFloat) -> some View {
        ShareRing(share: c.share, text: percent(c), color: .good, size: size)
    }

    private func percent(_ c: IronBoard.Checks) -> String { "\(Int((c.share * 100).rounded()))%" }

    // MARK: Sizes

    private func small(_ c: IronBoard.Checks, _ look: Look) -> some View {
        GeometryReader { box in
            VStack(spacing: 5) {
                title(look).frame(height: 16)
                ring(c, max(44, min(84, box.size.height - 56)))
                counts(c, look).frame(height: 30)
            }
            .frame(width: box.size.width, height: box.size.height)
        }
    }

    private func medium(_ c: IronBoard.Checks, _ look: Look) -> some View {
        GeometryReader { box in
            HStack(spacing: 16) {
                VStack(spacing: 7) {
                    title(look)
                    ring(c, 78)
                }
                .frame(width: 92)
                lines(c, look, height: box.size.height, slot: false)
            }
            .frame(width: box.size.width, height: box.size.height)
        }
    }

    @ViewBuilder private func large(_ c: IronBoard.Checks, _ look: Look) -> some View {
        let title = Text(look.t("Today's checks", "مهام اليوم")).font(look.display(24)).foregroundStyle(scheme.ink).lineLimit(1).minimumScaleFactor(0.7)
        GeometryReader { box in
            VStack(spacing: c.l.isEmpty ? 16 : 10) {
                if c.l.isEmpty { // protein alone
                    title
                    ring(c, min(170, box.size.height - 130))
                    protein(c, look).frame(height: 34)
                } else {
                    HStack(spacing: 14) {
                        ring(c, 64)
                        VStack(alignment: .leading, spacing: 5) { title; counts(c, look, wide: true) }
                        Spacer(minLength: 0)
                    }
                    .frame(height: 64)
                    lines(c, look, height: box.size.height - 74, slot: true)
                }
            }
            .frame(width: box.size.width, height: box.size.height)
        }
    }

    private var lock: some View {
        Gauge(value: e.checks?.share ?? 0) {
            Image(systemName: "checkmark")
        } currentValueLabel: {
            Text(verbatim: e.checks.map(percent) ?? "–").font(Look.clock(18)).environment(\.layoutDirection, .leftToRight)
        }
        .gaugeStyle(.accessoryCircularCapacity).lockBack()
    }

    // MARK: Parts

    /// What is done of each kind. No names: this is all that the small widget shows.
    private func counts(_ c: IronBoard.Checks, _ look: Look, wide: Bool = false) -> some View {
        let kinds = [("s", "pills.fill"), ("h", "checklist"), ("r", "heart.fill")].map { (c.count($0.0), $0.1) }.filter { $0.0.of > 0 }
        let parts = kinds.map { (text: "\($0.0.done)/\($0.0.of)", icon: $0.1, done: $0.0.done == $0.0.of) }
            + [(text: wide ? grams(c, look) : "\(Int(c.p.rounded()))/\(Int(c.t))", icon: "fork.knife", done: c.p >= c.t)]
        return HStack(spacing: wide ? 14 : 2) {
            ForEach(Array(parts.enumerated()), id: \.offset) { _, part in
                let icon = Image(systemName: part.icon).font(.system(size: 11, weight: .bold)).foregroundStyle(part.done ? Color.good : scheme.soft)
                let text = Text(verbatim: part.text).font(look.bold(12)).monospacedDigit().foregroundStyle(part.done ? Color.good : scheme.ink)
                    .lineLimit(1).minimumScaleFactor(0.7)
                if wide {
                    HStack(spacing: 4) { icon; text }
                } else {
                    VStack(spacing: 2) { icon.frame(height: 12); text }.frame(maxWidth: .infinity)
                }
            }
        }
    }

    private func grams(_ c: IronBoard.Checks, _ look: Look) -> String {
        look.t("\(Int(c.p.rounded()))/\(Int(c.t)) g", "\(Int(c.p.rounded()))/\(Int(c.t)) غ")
    }

    /// As many lines as fit, and protein under them.
    private func lines(_ c: IronBoard.Checks, _ look: Look, height: CGFloat, slot: Bool) -> some View {
        let gap: CGFloat = 4, last: CGFloat = 34, fit = Int((height - last) / (26 + gap)), show = c.pick(fit)
        let each = show.isEmpty ? 0 : min(36, (height - last) / CGFloat(show.count) - gap)
        return VStack(spacing: gap) {
            ForEach(Array(show.enumerated()), id: \.offset) { _, item in
                if #available(iOS 17.0, *) {
                    Toggle(isOn: item.x, intent: IronCheckButton(day: c.d, kind: item.k, item: item.i, on: !item.x)) { Text(verbatim: item.n) }
                        .toggleStyle(CheckStyle(item: item, look: look, slot: slot)).frame(height: each)
                } else {
                    CheckLine(item: item, on: item.x, look: look, slot: slot).frame(height: each)
                }
            }
            if slot, !show.isEmpty { Spacer(minLength: 0) }
            protein(c, look).frame(height: last)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private func protein(_ c: IronBoard.Checks, _ look: Look) -> some View {
        let p = Int(c.p.rounded()), t = Int(c.t), teal = Color(hex: Self.teal)
        return HStack(spacing: 10) {
            VStack(alignment: .leading, spacing: 5) {
                Text(look.t("Protein \(p) of \(t) g", "البروتين \(p) من \(t) غ")).font(look.bold(13)).foregroundStyle(scheme.ink).lineLimit(1).minimumScaleFactor(0.7)
                GeometryReader { bar in
                    ZStack(alignment: .leading) {
                        Capsule().fill(scheme.fill)
                        Capsule().fill(teal).frame(width: bar.size.width * min(1, max(0, c.p / max(1, c.t)))).widgetAccentable()
                    }
                }
                .frame(height: 6)
            }
            if #available(iOS 17.0, *) {
                Button(intent: IronCheckButton(day: c.d, kind: "p", item: "", on: true)) {
                    Text(look.t("+20 g", "+20 غ")).font(look.bold(13)).foregroundStyle(.white).lineLimit(1)
                        .frame(width: 58, height: 32).background(teal, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                }
                .buttonStyle(.plain).accessibilityLabel(Text(look.t("Add 20 grams of protein", "أضف 20 غ بروتين")))
            }
        }
    }
}

struct ChecksWidget: Widget {
    static let kind = "IronChecks"
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: Self.kind, provider: ChecksProvider()) { ChecksView(e: $0) }
            .configurationDisplayName(Text(verbatim: Look.phone("Today's checks", "مهام اليوم")))
            .description(Text(verbatim: Look.phone("Supplements, habits and protein.", "المكمّلات والعادات والبروتين.")))
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryCircular])
    }
}
