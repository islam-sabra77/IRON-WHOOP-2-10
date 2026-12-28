import UIKit
import AVFoundation
import VisionKit

/// Scans a food barcode with the phone's own scanner. `done` gets the number, or nil when it was closed.
@MainActor
final class IronScanner: NSObject, DataScannerViewControllerDelegate, UIAdaptivePresentationControllerDelegate {
    static var available: Bool { DataScannerViewController.isSupported && !cameraBlocked }
    private static var cameraBlocked: Bool { AVCaptureDevice.authorizationStatus(for: .video) == .denied }

    let controller: UINavigationController
    private let scanner: DataScannerViewController
    private var done: ((String?) -> Void)?

    init(done: @escaping (String?) -> Void) {
        self.done = done
        scanner = DataScannerViewController(recognizedDataTypes: [.barcode(symbologies: [.ean13, .ean8, .upce])],
                                            isHighlightingEnabled: true)
        controller = UINavigationController(rootViewController: scanner)
        super.init()
        scanner.delegate = self
        scanner.navigationItem.leftBarButtonItem = UIBarButtonItem(systemItem: .cancel, primaryAction: UIAction { [weak self] _ in
            self?.finish(nil)
        })
        controller.presentationController?.delegate = self
        AVCaptureDevice.requestAccess(for: .video) { allowed in
            DispatchQueue.main.async { [weak self] in
                guard let self, self.done != nil else { return }
                if allowed { try? self.scanner.startScanning() } else { self.finish(nil) }
            }
        }
    }

    func dataScanner(_ dataScanner: DataScannerViewController, didAdd addedItems: [RecognizedItem], allItems: [RecognizedItem]) {
        for case .barcode(let code) in addedItems {
            if let value = code.payloadStringValue { finish(value); return }
        }
    }

    func presentationControllerDidDismiss(_ presentationController: UIPresentationController) { finish(nil) }

    private func finish(_ code: String?) {
        guard let done else { return }
        self.done = nil
        scanner.stopScanning()
        if controller.presentingViewController != nil {
            controller.dismiss(animated: true) { done(code) }
        } else {
            done(code)
        }
    }
}
