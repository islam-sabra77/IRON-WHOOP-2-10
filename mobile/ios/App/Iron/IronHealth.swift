import Foundation
import HealthKit

/// Apple Health, read only: sleep, and HRV and heart rate while asleep. js/49-health.js turns them into a recovery.
/// Only what the Apple Watch itself measured counts: other apps and typed-in numbers are left out, so one person's
/// nights are always measured the same way. Apple never says whether reading was allowed: a no looks like no data.
enum IronHealth {
    static let store = HKHealthStore()
    private static let sleep = HKCategoryType(.sleepAnalysis)
    private static let hrv = HKQuantityType(.heartRateVariabilitySDNN)
    private static let heart = HKQuantityType(.heartRate)
    private static let read: Set<HKObjectType> = [sleep, hrv, heart]

    static var available: Bool { HKHealthStore.isHealthDataAvailable() }

    /// Apple's question hasn't been answered on this phone yet.
    static func mustAsk() async throws -> Bool {
        try await store.statusForAuthorizationRequest(toShare: [], read: read) == .shouldRequest
    }

    static func ask() async throws {
        try await store.requestAuthorization(toShare: [], read: read)
    }

    /// Pieces of sleep: start and end in ms, stage (0 awake, 1 core or unknown, 2 deep, 3 REM) and, when known, minutes from UTC.
    static func nights(days: Int) async throws -> [[Double]] {
        let since = Calendar.current.date(byAdding: .day, value: -days, to: .now) ?? .now
        let query = HKSampleQueryDescriptor(
            predicates: [.categorySample(type: sleep, predicate: HKQuery.predicateForSamples(withStart: since, end: nil))],
            sortDescriptors: [SortDescriptor(\.startDate)]
        )
        return try await query.result(for: store).filter(measured).compactMap { piece in
            let stage: Double
            switch HKCategoryValueSleepAnalysis(rawValue: piece.value) {
            case .awake: stage = 0
            case .asleepCore, .asleepUnspecified: stage = 1
            case .asleepDeep: stage = 2
            case .asleepREM: stage = 3
            default: return nil // in bed is not asleep
            }
            var out = [piece.startDate.timeIntervalSince1970 * 1000, piece.endDate.timeIntervalSince1970 * 1000, stage]
            if let name = piece.metadata?[HKMetadataKeyTimeZone] as? String, let zone = TimeZone(identifier: name) {
                out.append(Double(zone.secondsFromGMT(for: piece.endDate) / 60))
            }
            return out
        }
    }

    /// One night: every HRV reading (SDNN, ms) and the average heart rate between falling asleep and waking up.
    static func night(from: Date, to: Date) async throws -> (hrv: [Double], heart: Double?) {
        let waves = try await values(hrv, .secondUnit(with: .milli), from, to)
        let beats = try await values(heart, .count().unitDivided(by: .minute()), from, to)
        return (waves, beats.isEmpty ? nil : beats.reduce(0, +) / Double(beats.count))
    }

    private static func values(_ type: HKQuantityType, _ unit: HKUnit, _ from: Date, _ to: Date) async throws -> [Double] {
        let query = HKSampleQueryDescriptor(
            predicates: [.quantitySample(type: type, predicate: HKQuery.predicateForSamples(withStart: from, end: to))],
            sortDescriptors: [SortDescriptor(\.startDate)]
        )
        return try await query.result(for: store).filter(measured).map { $0.quantity.doubleValue(for: unit) }
    }

    private static func measured(_ sample: HKSample) -> Bool {
        if sample.metadata?[HKMetadataKeyWasUserEntered] as? Bool == true { return false }
        let source = sample.sourceRevision.source.bundleIdentifier
        #if DEBUG
        if source == Bundle.main.bundleIdentifier { return true } // the made-up nights of mobile/test/health.js
        #endif
        return source.hasPrefix("com.apple.health.")
    }

    // MARK: IRON's own copy of the nights

    /// Kept in a file that only opens while the phone is unlocked and that no iPhone or iCloud backup copies.
    private static var file: URL? {
        try? FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
            .appendingPathComponent("health.json")
    }

    static func keep(_ text: String) throws {
        guard var file else { throw CocoaError(.fileNoSuchFile) }
        try Data(text.utf8).write(to: file, options: [.atomic, .completeFileProtection])
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try file.setResourceValues(values)
    }

    static var kept: String? {
        file.flatMap { try? Data(contentsOf: $0) }.map { String(decoding: $0, as: UTF8.self) }
    }

    static func forget() {
        if let file { try? FileManager.default.removeItem(at: file) }
    }

    #if DEBUG
    /// Test builds only: writes made-up nights, so a simulated iPhone without a watch has something to read.
    static func seed(_ nights: [[Double]]) async throws {
        try await store.requestAuthorization(toShare: [sleep, hrv, heart], read: read)
        var samples: [HKSample] = []
        for night in nights where night.count == 4 { // start and end in ms, HRV, heart rate; 0 leaves one out
            let from = Date(timeIntervalSince1970: night[0] / 1000), to = Date(timeIntervalSince1970: night[1] / 1000)
            let piece = to.timeIntervalSince(from) / 10
            let stages: [HKCategoryValueSleepAnalysis] = [.asleepCore, .asleepDeep, .asleepDeep, .asleepCore, .asleepREM, .asleepCore, .awake, .asleepCore, .asleepREM, .asleepREM]
            for (index, stage) in stages.enumerated() {
                let start = from.addingTimeInterval(Double(index) * piece), length = stage == .awake ? min(piece, 900) : piece
                samples.append(HKCategorySample(type: sleep, value: stage.rawValue, start: start, end: start.addingTimeInterval(length)))
                let at = start.addingTimeInterval(60), drift = Double(index % 3 - 1)
                if night[2] > 0 {
                    samples.append(HKQuantitySample(type: hrv, quantity: HKQuantity(unit: .secondUnit(with: .milli), doubleValue: night[2] + drift * 3), start: at, end: at.addingTimeInterval(60)))
                }
                if night[3] > 0 {
                    samples.append(HKQuantitySample(type: heart, quantity: HKQuantity(unit: .count().unitDivided(by: .minute()), doubleValue: night[3] + drift), start: at, end: at))
                }
            }
        }
        try await store.save(samples)
    }

    /// Takes back everything the test wrote.
    static func unseed() async throws {
        let mine = HKQuery.predicateForObjects(from: HKSource.default())
        for type in [sleep, hrv, heart] as [HKObjectType] { _ = try? await store.deleteObjects(of: type, predicate: mine) }
    }
    #endif
}
