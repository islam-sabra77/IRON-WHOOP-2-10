import SwiftUI
import WidgetKit

/// IRON's colors and letters, the same as css/app.css.
extension Color {
    init(hex: String) {
        let v = UInt32(hex.dropFirst(), radix: 16) ?? 0x2F5BFF
        self.init(.sRGB, red: Double(v >> 16 & 255) / 255, green: Double(v >> 8 & 255) / 255, blue: Double(v & 255) / 255)
    }

    static let navy = Color(hex: "#191A4A")
    static let night = Color(hex: "#0E0F2E")
    static let iron = Color(hex: "#FF6A13")
    static let blue = Color(hex: "#2F5BFF")
    static let good = Color(hex: "#12B76A")

    /// IRON's colors on black or navy: the blue is lifted so that it reads as well as the others.
    static func lit(_ hex: String) -> Color { hex.uppercased() == "#2F5BFF" ? Color(hex: "#6F8DFF") : Color(hex: hex) }
}

struct Look {
    var ar: Bool
    func t(_ en: String, _ arabic: String) -> String { ar ? arabic : en }
    func text(_ size: CGFloat) -> Font { .custom(ar ? "IronCairo-Text" : "IronArchivo-Text", fixedSize: size) }
    func bold(_ size: CGFloat) -> Font { .custom(ar ? "IronCairo-Bold" : "IronArchivo-Bold", fixedSize: size) }
    /// Headlines: IRON's narrow, heavy letters. Arabic letters need more room, so they are a little smaller.
    func display(_ size: CGFloat) -> Font { ar ? .custom("IronCairo-Bold", fixedSize: size * 0.8) : Look.clock(size) }
    /// Exercise names are often in Latin letters, also in Arabic.
    func name(_ s: String, _ size: CGFloat) -> Font { Look.arabic(s) ? .custom("IronCairo-Bold", fixedSize: size) : .custom("IronArchivo-Bold", fixedSize: size) }
    static func arabic(_ s: String) -> Bool { s.unicodeScalars.contains { (0x0600...0x06FF).contains($0.value) } }
    /// Cairo leaves far more air above and below a line than Archivo.
    var tight: CGFloat { ar ? -4 : 0 }
    /// The phone runs from right to left, whatever IRON's language is.
    static let phoneFlips = Locale.Language(identifier: Locale.preferredLanguages.first ?? "en").characterDirection == .rightToLeft
    static func clock(_ size: CGFloat) -> Font { .custom("IronArchivo-Display", fixedSize: size) }
}

extension View {
    /// Direction and digits follow IRON's language, not the phone's.
    func iron(_ ar: Bool) -> some View {
        environment(\.layoutDirection, ar ? .rightToLeft : .leftToRight)
            .environment(\.locale, Locale(identifier: ar ? "ar@numbers=latn" : "en"))
    }

    /// The card's background. iOS 17 and later can take it away, in StandBy for example.
    @ViewBuilder func card<B: View>(_ back: B) -> some View {
        if #available(iOS 17.0, *) {
            containerBackground(for: .widget) { back }
        } else {
            padding(16).frame(maxWidth: .infinity, maxHeight: .infinity).background(back)
        }
    }
}

/// White in light mode, navy in dark mode, like IRON's own cards.
struct CardBack: View {
    @Environment(\.colorScheme) private var scheme
    var body: some View {
        scheme == .dark ? LinearGradient(colors: [Color(hex: "#1C1E52"), .night], startPoint: .top, endPoint: .bottom)
            : LinearGradient(colors: [.white, Color(hex: "#F3F5FF")], startPoint: .top, endPoint: .bottom)
    }
}

extension ColorScheme {
    var ink: Color { self == .dark ? Color(hex: "#EEF0FF") : .navy }
    var soft: Color { self == .dark ? Color(hex: "#A5AAD8") : Color(hex: "#5E6390") }
    var fill: Color { self == .dark ? Color(hex: "#2A2D68") : Color(hex: "#E6EAFF") }
    func tone(_ hex: String) -> Color { self == .dark ? .lit(hex) : Color(hex: hex) }
}

/// Counts down by itself, with no help from the app.
struct Clock: View {
    let to: Double
    var from: Double?
    var body: some View {
        let end = Date(timeIntervalSince1970: to)
        Text(timerInterval: min(from.map { Date(timeIntervalSince1970: $0) } ?? .now, end)...end, countsDown: true)
            .monospacedDigit()
    }
}
