import Foundation
import ImageIO
import React
import Vision

/// Text recognition on a still image file (Apple Vision, VNRecognizeTextRequest).
/// Bridge: classic native module (Swift class + RCT_EXTERN_MODULE in TextRecognizerModule.m),
/// reached from JS as NativeModules.ReapEatTextRecognizer. No live frames.
@objc(ReapEatTextRecognizer)
class ReapEatTextRecognizer: NSObject {

  @objc static func requiresMainQueueSetup() -> Bool { false }

  /// JS reads this as NativeModules.ReapEatTextRecognizer.isSimulator. Compiled in, not detected
  /// at run time: true only in a build for the iOS Simulator. The developer sample-photo button
  /// (which uses Mac file paths) is shown only when this is true.
  @objc func constantsToExport() -> [AnyHashable: Any]! {
    #if targetEnvironment(simulator)
      return ["isSimulator": true]
    #else
      return ["isSimulator": false]
    #endif
  }

  private let workQueue = DispatchQueue(
    label: "reapeat.textrecognizer", qos: .userInitiated)

  /// options: { languages?: string[], usesLanguageCorrection?: boolean }
  /// resolves: [{ text, confidence, box: { x, y, width, height } }] (box normalised 0..1, origin top-left)
  @objc(recognizeText:options:resolver:rejecter:)
  func recognizeText(
    _ imageUri: String,
    options: NSDictionary?,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    let languages =
      (options?["languages"] as? [String]).flatMap { $0.isEmpty ? nil : $0 }
      ?? ["de-DE", "en-US"]
    let correction = (options?["usesLanguageCorrection"] as? Bool) ?? false

    workQueue.async {
      guard let url = ReapEatTextRecognizer.fileURL(from: imageUri) else {
        reject("E_BAD_URI", "The photo reference is not a local file.", nil)
        return
      }
      guard FileManager.default.isReadableFile(atPath: url.path) else {
        reject("E_FILE_NOT_FOUND", "The photo file could not be read.", nil)
        return
      }
      guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
        let cgImage = CGImageSourceCreateImageAtIndex(source, 0, nil)
      else {
        reject("E_IMAGE_UNREADABLE", "The photo could not be decoded.", nil)
        return
      }
      // EXIF orientation: the decoded pixels are not rotated, Vision needs the orientation.
      var orientation = CGImagePropertyOrientation.up
      if let props = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
        let raw = props[kCGImagePropertyOrientation] as? UInt32,
        let parsed = CGImagePropertyOrientation(rawValue: raw)
      {
        orientation = parsed
      }

      let request = VNRecognizeTextRequest()
      request.recognitionLevel = .accurate
      request.recognitionLanguages = languages
      request.usesLanguageCorrection = correction

      let handler = VNImageRequestHandler(cgImage: cgImage, orientation: orientation, options: [:])
      do {
        try handler.perform([request])
      } catch {
        reject("E_VISION_FAILED", "Vision failed: \(error.localizedDescription)", error)
        return
      }

      var lines: [[String: Any]] = []
      for observation in request.results ?? [] {
        guard let candidate = observation.topCandidates(1).first else { continue }
        let b = observation.boundingBox  // Vision origin is bottom-left; convert to top-left
        lines.append([
          "text": candidate.string,
          "confidence": Double(candidate.confidence),
          "box": [
            "x": Double(b.origin.x),
            "y": Double(1.0 - b.origin.y - b.size.height),
            "width": Double(b.size.width),
            "height": Double(b.size.height),
          ],
        ])
      }
      resolve(lines)
    }
  }

  // MARK: Scanner photo files (SEC-02A). Paths are never put into messages or logs.

  /// Creates `<tmp>/ReapEatScan` if needed and resolves its path, for TakePhotoOptions `path`.
  @objc(scanCaptureDirectory:rejecter:)
  func scanCaptureDirectory(
    _ resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    do {
      resolve(try ScanCaptureFiles.ensureFolder())
    } catch {
      reject("E_SCAN_FOLDER", "The scanner folder could not be prepared.", nil)
    }
  }

  /// Removes one scanner capture (see ScanCaptureFiles.remove). Resolves true when a file was removed.
  /// Runs on the same serial queue as recognizeText, so it never removes a file that an OCR call is still reading.
  @objc(removeScanCapture:resolver:rejecter:)
  func removeScanCapture(
    _ uri: String,
    resolver resolve: @escaping RCTPromiseResolveBlock,
    rejecter reject: @escaping RCTPromiseRejectBlock
  ) {
    workQueue.async {
      resolve(ScanCaptureFiles.remove(uri: uri))
    }
  }

  private static func fileURL(from uri: String) -> URL? {
    if uri.hasPrefix("file://") {
      return URL(string: uri).map { URL(fileURLWithPath: $0.path) }
    }
    if uri.hasPrefix("/") { return URL(fileURLWithPath: uri) }
    return nil
  }
}
