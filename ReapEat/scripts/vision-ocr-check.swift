// Feasibility check: Apple Vision text recognition on still images, run on the Mac.
// Usage (from ReapEat/):
//   swiftc -O scripts/vision-ocr-check.swift -o /tmp/vision-ocr-check
//   /tmp/vision-ocr-check docs/feasibility/ocr-samples > docs/feasibility/vision-ocr-raw-2026-11-30.json
// or: swift scripts/vision-ocr-check.swift docs/feasibility/ocr-samples
// Prints JSON (text only, no image data). Evidence level: Mac, not the iOS app, not a device.

import Foundation
import Vision
import CoreGraphics
import ImageIO

func loadImage(_ url: URL) -> CGImage? {
  guard let src = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
  return CGImageSourceCreateImageAtIndex(src, 0, nil)
}

func run(_ image: CGImage, languageCorrection: Bool) -> [String: Any] {
  let request = VNRecognizeTextRequest()
  request.recognitionLevel = .accurate
  request.recognitionLanguages = ["de-DE", "en-US"]
  request.usesLanguageCorrection = languageCorrection
  let handler = VNImageRequestHandler(cgImage: image, options: [:])
  let start = DispatchTime.now()
  var failure: String? = nil
  do { try handler.perform([request]) } catch let e { failure = "\(e)" }
  let ms = Double(DispatchTime.now().uptimeNanoseconds - start.uptimeNanoseconds) / 1_000_000
  var lines: [[String: Any]] = []
  for obs in (request.results ?? []) {
    guard let top = obs.topCandidates(1).first else { continue }
    let b = obs.boundingBox  // normalised, origin bottom-left
    lines.append([
      "text": top.string,
      "confidence": Double(top.confidence),
      "box": ["x": Double(b.origin.x), "y": Double(b.origin.y),
              "w": Double(b.size.width), "h": Double(b.size.height)],
    ])
  }
  var out: [String: Any] = ["elapsedMs": (ms * 10).rounded() / 10, "lines": lines]
  if let e = failure { out["error"] = e }
  return out
}

let dir = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "docs/feasibility/ocr-samples"
let dirURL = URL(fileURLWithPath: dir)
let files = ((try? FileManager.default.contentsOfDirectory(atPath: dir)) ?? [])
  .filter { $0.lowercased().hasSuffix(".jpeg") || $0.lowercased().hasSuffix(".jpg") }
  .sorted()

var supported: [String] = []
let probe = VNRecognizeTextRequest()
probe.recognitionLevel = .accurate
if let langs = try? probe.supportedRecognitionLanguages() { supported = langs }

var images: [[String: Any]] = []
for name in files {
  guard let img = loadImage(dirURL.appendingPathComponent(name)) else {
    images.append(["file": name, "error": "could not load image"])
    continue
  }
  // First run warms up the models and is discarded, so timings are not dominated by load time.
  _ = run(img, languageCorrection: true)
  images.append([
    "file": name,
    "width": img.width, "height": img.height,
    "languageCorrectionOn": run(img, languageCorrection: true),
    "languageCorrectionOff": run(img, languageCorrection: false),
  ])
}

let root: [String: Any] = [
  "tool": "scripts/vision-ocr-check.swift",
  "os": ProcessInfo.processInfo.operatingSystemVersionString,
  "recognitionLevel": "accurate",
  "requestedLanguages": ["de-DE", "en-US"],
  "supportedRecognitionLanguagesIncludeGerman": supported.contains { $0.hasPrefix("de") },
  "supportedRecognitionLanguages": supported,
  "note": "Timings are per request after one discarded warm-up run, on a Mac. They say nothing about an iPhone.",
  "images": images,
]
let data = try JSONSerialization.data(withJSONObject: root, options: [.prettyPrinted, .sortedKeys])
FileHandle.standardOutput.write(data)
FileHandle.standardOutput.write("\n".data(using: .utf8)!)
