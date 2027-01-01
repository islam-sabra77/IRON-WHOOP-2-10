import ActivityKit
import Foundation

/// IRON's running timer in a form the phone can keep without IRON's screens: they sleep while another app is open.
/// js/48-live.js sends it, the buttons in the Dynamic Island, on the lock screen and in the widget change it,
/// and IRON takes the result back when it is on screen again.
struct IronTimer: Codable, Hashable {
    struct Phase: Codable, Hashable {
        var l: String // what it is called: "Rest", "Left side", "Hard 2/8"
        var s: Double // seconds
        var c: String // color
        var t = "" // the alert when it ends
        var b = ""
    }

    var id: String
    var rest: Bool
    var phases: [Phase]
    var i = 0
    var end: Double // seconds since 1970, when the phase that is on ends
    var paused = false
    var left: Double = 0 // while paused
    var adj: Double = 0 // every -15 and +15 together
    var raw = "" // what IRON's screens need to go on with it after a restart

    /// Phases follow each other by themselves, so after a while away more than one may have passed.
    mutating func advance(_ now: Double = Date().timeIntervalSince1970) {
        while !paused, now >= end, i < phases.count - 1 {
            i += 1
            end += phases[i].s
        }
    }

    func over(_ now: Double = Date().timeIntervalSince1970) -> Bool { !paused && i >= phases.count - 1 && now >= end }

    func remaining(_ now: Double = Date().timeIntervalSince1970) -> Double { max(0, paused ? left : end - now) }

    /// How long it really ran, as js/41-actual-time.js counts it.
    func ran(_ now: Double = Date().timeIntervalSince1970) -> Double {
        max(0, phases.prefix(i + 1).reduce(0) { $0 + $1.s } + adj - remaining(now)).rounded()
    }

    mutating func add(_ seconds: Double, _ now: Double = Date().timeIntervalSince1970) {
        let was = paused ? left : end
        if paused { left = max(1, left + seconds) } else { end = max(now + 1, end + seconds) }
        adj += (paused ? left : end) - was
    }

    mutating func togglePause(_ now: Double = Date().timeIntervalSince1970) {
        if paused { end = now + left } else { left = max(0, end - now) }
        paused.toggle()
    }

    /// The moment each phase that is left ends.
    var ends: [Double] {
        var at = end
        return (i..<phases.count).map { n in
            if n > i { at += phases[n].s }
            return at
        }
    }
}

/// The words around the timer, already in the person's language.
struct IronScene: Codable, Hashable {
    var ar = false
    var workout = false // the full-screen workout is open: stay between timers too
    var lead = "" // "Next"
    var name = "" // "Barbell bench press"
    var detail = "" // "Set 3 of 4 · 60 kg × 8"
    var count = "" // "3/4"
    var color = "#2F5BFF"
}

/// What the Dynamic Island and the lock screen show. Everything in it stays true by itself while IRON sleeps.
struct IronActivity: ActivityAttributes {
    struct Part: Codable, Hashable {
        var a: Double // starts
        var b: Double // ends
        var c: String
        var l: String
    }

    struct ContentState: Codable, Hashable {
        var parts: [Part] = [] // empty: no timer is running
        var i = 0
        var left: Double? // paused, with this much to go
        var rest = true
        var go = "" // "Your turn."
        var scene = IronScene()
    }
}

extension IronActivity.ContentState {
    init(timer: IronTimer?, scene: IronScene, now: Double = Date().timeIntervalSince1970) {
        self.scene = scene
        guard let timer else { return }
        rest = timer.rest
        i = timer.i
        left = timer.paused ? timer.left : nil
        go = timer.phases.last?.t ?? ""
        let ends = timer.ends
        // the phase that is on starts where a full one would have, or now after a +15
        let start = min(now, (timer.paused ? now + timer.left : timer.end) - timer.phases[timer.i].s)
        var at = start - timer.phases.prefix(timer.i).reduce(0) { $0 + $1.s }
        parts = timer.phases.enumerated().map { n, phase in
            let b = n < timer.i ? at + phase.s : timer.paused ? (n == timer.i ? now + timer.left : at + phase.s) : ends[n - timer.i]
            defer { at = b }
            return IronActivity.Part(a: at.rounded(toPlaces: 1), b: b.rounded(toPlaces: 1), c: phase.c, l: n == timer.i ? phase.l : "") // short: iOS takes 4 KB at most
        }
    }
}

extension Double {
    func rounded(toPlaces places: Int) -> Double {
        let by = Foundation.pow(10, Double(places))
        return (self * by).rounded() / by
    }

    /// "1:05", as IRON writes it
    var clock: String {
        let s = Int(self.rounded(.up))
        return "\(s / 60):" + String(format: "%02d", s % 60)
    }
}

/// What the widgets show, written by IRON's screens (js/48-live.js) and kept on this phone only.
struct IronBoard: Codable, Hashable {
    struct Day: Codable, Hashable {
        var d: String // 2026-12-31
        var n = "" // session
        var f = "" // what it trains
        var m = "" // "6 moves · 58 min"
        var c = "#8E97BF"
        var k = "" // rest, none, or a training day
        var p: Double = 0 // how much is done, 0 to 1
        var x = false // done
    }

    struct Recovery: Codable, Hashable {
        var d: String
        var v: Int
        var c: String
        var l = "" // "Lighter session"
    }

    /// Today's checks of one day, as on IRON's Home: supplements, habits, recovery sessions, and protein.
    struct Checks: Codable, Hashable {
        struct Item: Codable, Hashable {
            var k: String // s: supplement, h: habit, r: recovery session
            var i: String
            var n: String
            var s = "" // "5 g"
            var w = "" // "Morning"
            var x = false // done
        }

        var d: String
        var l: [Item] = []
        var p: Double = 0 // protein eaten and planned, in grams
        var t: Double = 0
    }

    var ar = false
    var on = true // the person lets widgets show recovery
    var days: [Day] = []
    var rec: Recovery?
    var dow: [String] = [] // Sunday first
    var chk: [Checks]? // today and the week after it, so that a new day starts by itself
}

extension IronBoard.Checks {
    /// The same share as the ring on Home: every line counts as one, and protein counts as one for the part that is eaten.
    var share: Double { (Double(l.filter(\.x).count) + min(1, p / max(1, t))) / Double(l.count + 1) }

    func count(_ kind: String) -> (done: Int, of: Int) {
        let some = l.filter { $0.k == kind }
        return (some.filter(\.x).count, some.count)
    }

    /// The lines that fit: what is still open first, in IRON's own order.
    func pick(_ most: Int) -> [Item] {
        guard l.count > most else { return l }
        let all = l.enumerated().map { ($0.offset, $0.element) }, open = all.filter { !$0.1.x }, done = all.filter { $0.1.x }
        return (open + done.reversed()).prefix(max(0, most)).sorted { $0.0 < $1.0 }.map { $0.1 }
    }

    /// With what was ticked on a widget since IRON last wrote this.
    func with(_ ticks: [IronTick]) -> Self {
        var out = self
        for tick in ticks where tick.d == d {
            if tick.k == "p" { out.p += IronTick.protein }
            if let n = out.l.firstIndex(where: { $0.k == tick.k && $0.i == tick.i }) { out.l[n].x = tick.on }
        }
        return out
    }
}

/// Something ticked on a widget. It waits here until IRON's screens have saved it.
struct IronTick: Codable, Hashable {
    static let protein = 20.0 // grams, the same button as on Home
    var id: String
    var d: String
    var k: String // as IronBoard.Checks.Item, or p for protein
    var i: String
    var on: Bool
}

/// The small shared store of the app and its widgets. Nothing in it leaves the phone.
enum IronStore {
    static let group = "group.com.trainiron.app"
    private static let box = UserDefaults(suiteName: group) ?? .standard

    struct Stopped: Codable, Hashable {
        var id: String
        var ran: Double
        var raw: String
    }

    private static func read<T: Decodable>(_ key: String, _ type: T.Type) -> T? {
        box.data(forKey: key).flatMap { try? JSONDecoder().decode(type, from: $0) }
    }

    private static func write<T: Encodable>(_ key: String, _ value: T?) {
        if let value, let data = try? JSONEncoder().encode(value) { box.set(data, forKey: key) } else { box.removeObject(forKey: key) }
    }

    static var timer: IronTimer? {
        get { read("timer", IronTimer.self) }
        set { write("timer", newValue) }
    }

    static var scene: IronScene {
        get { read("scene", IronScene.self) ?? IronScene(ar: Locale.preferredLanguages.first?.hasPrefix("ar") == true) }
        set { write("scene", newValue) }
    }

    /// The widgets' own copy can hold a recovery from Apple Health, so it is a file that no iPhone or iCloud backup copies.
    static var board: IronBoard? {
        get { boardFile.flatMap { try? Data(contentsOf: $0) }.flatMap { try? JSONDecoder().decode(IronBoard.self, from: $0) } }
        set {
            box.removeObject(forKey: "board") // where it was kept before
            guard var file = boardFile else { return }
            guard let newValue, let data = try? JSONEncoder().encode(newValue) else {
                try? FileManager.default.removeItem(at: file)
                return
            }
            try? data.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            var values = URLResourceValues()
            values.isExcludedFromBackup = true
            try? file.setResourceValues(values)
        }
    }

    private static var home: URL? { FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) }
    private static var boardFile: URL? { home?.appendingPathComponent("board.json") }

    /// What was ticked on widgets, oldest first. One small file each, so that IRON and a widget never write over each other.
    static var ticks: [IronTick] {
        tickFiles.sorted { $0.lastPathComponent < $1.lastPathComponent }
            .compactMap { try? Data(contentsOf: $0) }.compactMap { try? JSONDecoder().decode(IronTick.self, from: $0) }
    }

    private static var tickFolder: URL? { home?.appendingPathComponent("ticks", isDirectory: true) }
    private static var tickFiles: [URL] {
        tickFolder.flatMap { try? FileManager.default.contentsOfDirectory(at: $0, includingPropertiesForKeys: nil) } ?? []
    }

    static func tick(day: String, kind: String, item: String, on: Bool) {
        guard var folder = tickFolder else { return }
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? folder.setResourceValues(values)
        let id = String(format: "%013.0f", Date().timeIntervalSince1970 * 1000) + "-" + String(UUID().uuidString.prefix(8))
        guard let data = try? JSONEncoder().encode(IronTick(id: id, d: day, k: kind, i: item, on: on)) else { return }
        try? data.write(to: folder.appendingPathComponent(id + ".json"), options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }

    /// IRON has saved these.
    static func forget(ticks ids: Set<String>) {
        for file in tickFiles where ids.contains(file.deletingPathExtension().lastPathComponent) { try? FileManager.default.removeItem(at: file) }
    }

    /// Counts the buttons pressed outside IRON's screens. IRON sends back the number it last saw, see IronLive.set.
    static var presses: Int {
        get { box.integer(forKey: "presses") }
        set { box.set(newValue, forKey: "presses") }
    }

    /// A timer stopped outside IRON, until IRON's screens have taken note of it.
    static var stopped: Stopped? {
        get { read("stopped", Stopped.self) }
        set { write("stopped", newValue) }
    }

    /// Settings, Live timer.
    static var live: Bool {
        get { box.object(forKey: "live") as? Bool ?? true }
        set { box.set(newValue, forKey: "live") }
    }

    /// Rest alerts are on in IRON and allowed on the phone.
    static var alerts: Bool {
        get { box.bool(forKey: "alerts") }
        set { box.set(newValue, forKey: "alerts") }
    }

    static var bell: IronBell {
        get { box.string(forKey: "bell").flatMap(IronBell.init) ?? .iron }
        set { box.set(newValue.rawValue, forKey: "bell") }
    }

    static func clear() {
        board = nil
        for file in tickFiles { try? FileManager.default.removeItem(at: file) }
        for key in ["timer", "scene", "stopped", "live", "alerts", "bell"] { box.removeObject(forKey: key) }
    }
}
