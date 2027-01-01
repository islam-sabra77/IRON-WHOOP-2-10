import SwiftUI
import WidgetKit

struct BoardEntry: TimelineEntry {
    let date: Date
    var board: IronBoard?

    static let day: DateFormatter = {
        let f = DateFormatter()
        f.calendar = Calendar(identifier: .gregorian)
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd"
        return f
    }()

    var today: IronBoard.Day? { board?.days.first { $0.d == Self.day.string(from: date) } }
    /// Sunday to Saturday around this entry's day.
    var week: [IronBoard.Day] {
        guard let days = board?.days, let n = days.firstIndex(where: { $0.d == Self.day.string(from: date) }) else { return [] }
        let from = n / 7 * 7
        return Array(days[from..<min(from + 7, days.count)])
    }
    /// A recovery score belongs to its own day. Yesterday's never shows as today's.
    var recovery: IronBoard.Recovery? {
        guard let board, board.on, let rec = board.rec, rec.d == Self.day.string(from: date) else { return nil }
        return rec
    }
}

struct BoardProvider: TimelineProvider {
    func placeholder(in context: Context) -> BoardEntry { BoardEntry(date: .now, board: .sample) }
    func getSnapshot(in context: Context, completion: @escaping (BoardEntry) -> Void) {
        completion(BoardEntry(date: .now, board: IronStore.board ?? (context.isPreview ? .sample : nil)))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<BoardEntry>) -> Void) {
        let board = IronStore.board, calendar = Calendar.current, start = calendar.startOfDay(for: .now)
        // now, and every midnight that IRON has already planned
        let nights = (1..<8).compactMap { calendar.date(byAdding: .day, value: $0, to: start) }
        completion(Timeline(entries: [BoardEntry(date: .now, board: board)] + nights.map { BoardEntry(date: $0, board: board) }, policy: .atEnd))
    }
}

extension Look {
    /// Names in the widget list follow the phone's language: IRON's own isn't known there.
    static func phone(_ en: String, _ ar: String) -> String { Locale.preferredLanguages.first?.hasPrefix("ar") == true ? ar : en }
}

extension IronBoard {
    /// For the widget list only.
    static var sample: IronBoard {
        let ar = IronStore.scene.ar, f = BoardEntry.day, calendar = Calendar.current, now = Date()
        let from = calendar.date(byAdding: .day, value: 1 - calendar.component(.weekday, from: now), to: now) ?? now
        let plan: [(String, String, String)] = [("Upper", "الجزء العلوي", "#2F5BFF"), ("Lower", "الجزء السفلي", "#FF6A13"), ("Rest", "راحة", ""), ("Upper", "الجزء العلوي", "#2F5BFF"),
                                                ("Lower", "الجزء السفلي", "#FF6A13"), ("Rest", "راحة", ""), ("Long cardio", "كارديو طويل", "#7B4DFF")]
        let days = plan.enumerated().map { n, x in
            Day(d: f.string(from: calendar.date(byAdding: .day, value: n, to: from) ?? now), n: ar ? x.1 : x.0, f: x.2.isEmpty ? "" : ar ? "قوة" : "Strength",
                m: x.2.isEmpty ? "" : ar ? "6 تمارين · 58 د" : "6 moves · 58 min", c: x.2.isEmpty ? "#8E97BF" : x.2, k: x.2.isEmpty ? "rest" : "")
        }
        let list: [(String, String, String, Bool)] = [("s", "Creatine", "كرياتين", true), ("s", "Omega 3", "أوميغا 3", false), ("s", "Vitamin D3", "فيتامين D3", false),
                                                      ("h", "Drink 3 L of water", "اشرب 3 لترات ماء", true), ("h", "Walk 10 minutes", "امشِ 10 دقائق", false)]
        let items = list.enumerated().map { Checks.Item(k: $1.0, i: "\($0)", n: ar ? $1.2 : $1.1, x: $1.3) }
        return IronBoard(ar: ar, on: true, days: days, rec: .init(d: f.string(from: now), v: 72, c: "#16EC06", l: ar ? "جلسة كاملة" : "Full session"),
                         dow: ar ? ["ح", "ن", "ث", "ر", "خ", "ج", "س"] : ["S", "M", "T", "W", "T", "F", "S"],
                         chk: [Checks(d: f.string(from: now), l: items, p: 96, t: 160)])
    }
}

/// A ring that fills clockwise from the top around its number.
struct ShareRing: View {
    let share: Double?, text: String, color: Color
    var size: CGFloat = 84
    @Environment(\.colorScheme) private var scheme
    var body: some View {
        ZStack {
            Circle().stroke(scheme.fill, lineWidth: size * 0.11)
            if let share, share > 0 {
                Circle().trim(from: 0, to: min(1, max(0.02, share))).stroke(color, style: StrokeStyle(lineWidth: size * 0.11, lineCap: .round))
                    .rotationEffect(.degrees(-90)).widgetAccentable()
            }
            Text(verbatim: text).font(Look.clock(size * (text.count > 3 ? 0.29 : 0.34))).monospacedDigit().foregroundStyle(scheme.ink)
        }
        .padding(size * 0.055).frame(width: size, height: size)
        .environment(\.layoutDirection, .leftToRight) // from right to left iOS would start the ring at the bottom
    }
}

/// WHOOP's own ring colors around the score.
struct Gauge270: View {
    let rec: IronBoard.Recovery?
    var size: CGFloat = 84
    var body: some View {
        ShareRing(share: rec.map { max(0.02, Double($0.v) / 100) }, text: rec.map { "\($0.v)%" } ?? "–", color: Color(hex: rec?.c ?? "#16EC06"), size: size).privacySensitive()
    }
}

struct WeekRow: View {
    let e: BoardEntry, look: Look
    @Environment(\.colorScheme) private var scheme
    var body: some View {
        HStack(spacing: 0) {
            ForEach(Array(e.week.enumerated()), id: \.offset) { n, day in
                let now = day.d == e.today?.d
                VStack(spacing: 4) {
                    Text(verbatim: e.board?.dow.indices.contains(n) == true ? e.board!.dow[n] : "").font(look.bold(11)).foregroundStyle(now ? scheme.ink : scheme.soft)
                    ZStack {
                        Circle().fill(day.x ? Color.good : day.k.isEmpty ? scheme.tone(day.c).opacity(now ? 1 : 0.32) : scheme.fill)
                        if day.x { Image(systemName: "checkmark").font(.system(size: 9, weight: .black)).foregroundStyle(.white) }
                    }
                    .frame(width: 18, height: 18)
                    .overlay(Circle().stroke(now ? scheme.ink : .clear, lineWidth: 1.5).padding(-3))
                }
                .frame(maxWidth: .infinity)
            }
        }
    }
}

struct TodayView: View {
    let e: BoardEntry
    @Environment(\.widgetFamily) private var family
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        let look = Look(ar: e.board?.ar ?? IronStore.scene.ar)
        Group {
            switch family {
            case .accessoryInline: inline(look)
            case .accessoryRectangular: lock(look)
            case .systemMedium: medium(look)
            default: small(look)
            }
        }
        .iron(look.ar).widgetURL(URL(string: "trainiron://today"))
    }

    private func state(_ d: IronBoard.Day, _ look: Look) -> String {
        d.x ? look.t("Done", "تم") : d.p > 0 ? "\(Int(d.p * 100))%" : d.m.isEmpty ? d.f : d.m
    }

    private func name(_ look: Look) -> String { e.today?.n ?? look.t("Open IRON", "افتح IRON") }

    private func session(_ look: Look, size: CGFloat) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(look.t("Today", "اليوم")).font(look.bold(13)).foregroundStyle(scheme.tone(e.today?.c ?? "#2F5BFF")).widgetAccentable()
            Text(name(look)).font(look.display(size)).foregroundStyle(scheme.ink).lineLimit(2).minimumScaleFactor(0.6)
            if let d = e.today {
                if !d.f.isEmpty, d.k.isEmpty { Text(d.f).font(look.text(13)).foregroundStyle(scheme.soft).lineLimit(1).minimumScaleFactor(0.8) }
            }
        }
    }

    @ViewBuilder private func foot(_ look: Look) -> some View {
        if let d = e.today {
            HStack(spacing: 5) {
                if d.x { Image(systemName: "checkmark.circle.fill").foregroundStyle(Color.good) }
                Text(state(d, look)).lineLimit(2).minimumScaleFactor(0.8)
            }
            .font(look.bold(13)).foregroundStyle(scheme.ink)
        }
    }

    private func small(_ look: Look) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            session(look, size: 32)
            Spacer(minLength: 4)
            foot(look)
        }
        .frame(maxWidth: .infinity, alignment: .leading).card(CardBack())
    }

    private func medium(_ look: Look) -> some View {
        VStack(spacing: 8) {
            HStack(alignment: .center) {
                VStack(alignment: .leading, spacing: 3) { session(look, size: 28); foot(look) }
                Spacer(minLength: 8)
                if e.board?.on != false { Gauge270(rec: e.recovery, size: 70) }
            }
            Spacer(minLength: 0)
            WeekRow(e: e, look: look)
        }
        .card(CardBack())
    }

    private func lock(_ look: Look) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(look.t("Today", "اليوم")).font(look.bold(12)).widgetAccentable()
            Text(name(look)).font(look.display(22)).lineLimit(1).minimumScaleFactor(0.6)
            if let d = e.today { Text(state(d, look)).font(look.text(12)).lineLimit(1).minimumScaleFactor(0.7).opacity(0.8) }
        }
        .frame(maxWidth: .infinity, alignment: .leading).lockBack()
    }

    @ViewBuilder private func inline(_ look: Look) -> some View {
        Label { Text(verbatim: e.today.map { $0.x ? "\($0.n) ✓" : $0.n } ?? "IRON") } icon: { Image(systemName: "dumbbell.fill") }.lockBack()
    }
}

struct RecoveryView: View {
    let e: BoardEntry
    @Environment(\.widgetFamily) private var family
    @Environment(\.colorScheme) private var scheme
    var body: some View {
        let look = Look(ar: e.board?.ar ?? IronStore.scene.ar), rec = e.recovery
        Group {
            if family == .accessoryCircular {
                Gauge(value: Double(rec?.v ?? 0), in: 0...100) { Image(systemName: "heart.fill") } currentValueLabel: {
                    Text(verbatim: rec.map { "\($0.v)" } ?? "–").font(Look.clock(20))
                }
                .gaugeStyle(.accessoryCircular).privacySensitive().lockBack()
            } else {
                let words = rec?.l ?? look.t("Open IRON", "افتح IRON"), two = words.count > 20 // "Your check set a lighter session" takes two lines
                GeometryReader { box in
                    VStack(spacing: two ? 5 : 8) {
                        Text(look.t("Recovery", "التعافي")).font(look.bold(13)).foregroundStyle(scheme.soft)
                        Gauge270(rec: rec, size: max(44, min(80, box.size.height - (two ? 58 : 48))))
                        Text(words).font(look.bold(two ? 12 : 13)).foregroundStyle(scheme.ink).lineLimit(two ? 2 : 1).minimumScaleFactor(0.7).multilineTextAlignment(.center)
                    }
                    .frame(width: box.size.width, height: box.size.height)
                }
                .card(CardBack())
            }
        }
        .iron(look.ar).widgetURL(URL(string: "trainiron://recovery"))
    }
}

extension View {
    /// Lock screen widgets have no card of their own.
    @ViewBuilder func lockBack() -> some View {
        if #available(iOS 17.0, *) { containerBackground(for: .widget) { Color.clear } } else { self }
    }
}

struct TodayWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "IronToday", provider: BoardProvider()) { TodayView(e: $0) }
            .configurationDisplayName(Text(verbatim: Look.phone("Today", "اليوم")))
            .description(Text(verbatim: Look.phone("Your session and your week.", "جلستك وأسبوعك.")))
            .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryInline])
    }
}

struct RecoveryWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "IronRecovery", provider: BoardProvider()) { RecoveryView(e: $0) }
            .configurationDisplayName(Text(verbatim: Look.phone("Recovery", "التعافي")))
            .description(Text(verbatim: Look.phone("How ready you are today.", "مدى جاهزيتك اليوم.")))
            .supportedFamilies([.systemSmall, .accessoryCircular])
    }
}
