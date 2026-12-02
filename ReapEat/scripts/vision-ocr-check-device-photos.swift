// Feasibility check, step 3: Apple Vision text recognition on camera originals taken by the APP on a
// physical iPhone, recognised here on the Mac (macOS). NOT recognition on the phone.
// Usage (from ReapEat/):
//   swiftc -O scripts/vision-ocr-check-device-photos.swift -o /tmp/vision-ocr-device
//   /tmp/vision-ocr-device docs/feasibility/ocr-samples/device-2026-12-01 > docs/feasibility/vision-ocr-raw-device-photos-2026-12-01.json
// Original resolution only. EXIF orientation is read with CGImageSource and passed to Vision.
// accurate level, languages de-DE and en-US, usesLanguageCorrection false AND true.
// Output: text, confidence and normalised bounding boxes (origin TOP-LEFT, like the native module),
// elapsed ms per request after one discarded warm-up. No image data. The originals are only read.
// File names are kept as they are (UUIDs); the photos are private and git-ignored.

import Foundation
import Vision
import CoreGraphics
import ImageIO

func recognise(_ image: CGImage, _ orientation: CGImagePropertyOrientation, correction: Bool) -> [String: Any] {
  let request = VNRecognizeTextRequest()
  request.recognitionLevel = .accurate
  request.recognitionLanguages = ["de-DE", "en-US"]
  request.usesLanguageCorrection = correction
  let handler = VNImageRequestHandler(cgImage: image, orientation: orientation, options: [:])
  let start = DispatchTime.now()
  var failure: String? = nil
  do { try handler.perform([request]) } catch let e { failure = "\(e)" }
  let ms = Double(DispatchTime.now().uptimeNanoseconds - start.uptimeNanoseconds) / 1_000_000
  var lines: [[String: Any]] = []
  for obs in (request.results ?? []) {
    guard let top = obs.topCandidates(1).first else { continue }
    let b = obs.boundingBox  // bottom-left origin -> top-left
    func r(_ v: Double) -> Double { (v * 10000).rounded() / 10000 }
    lines.append([
      "text": top.string,
      "confidence": Double(top.confidence),
      "box": ["x": r(Double(b.origin.x)), "y": r(Double(1.0 - b.origin.y - b.size.height)),
              "width": r(Double(b.size.width)), "height": r(Double(b.size.height))],
    ])
  }
  var out: [String: Any] = ["elapsedMs": (ms * 10).rounded() / 10, "lines": lines]
  if let e = failure { out["error"] = e }
  return out
}

let dir = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "docs/feasibility/ocr-samples/device-2026-12-01"
let dirURL = URL(fileURLWithPath: dir)
let names = ((try? FileManager.default.contentsOfDirectory(atPath: dir)) ?? [])
  .filter { let l = $0.lowercased(); return l.hasSuffix(".heic") || l.hasSuffix(".jpeg") || l.hasSuffix(".jpg") }
  .sorted()

var images: [[String: Any]] = []
for name in names {
  let url = dirURL.appendingPathComponent(name)
  guard let src = CGImageSourceCreateWithURL(url as CFURL, nil),
    let img = CGImageSourceCreateImageAtIndex(src, 0, nil) else {
    images.append(["file": name, "error": "could not load image"]); continue
  }
  let props = CGImageSourceCopyPropertiesAtIndex(src, 0, nil) as? [CFString: Any]
  let raw = (props?[kCGImagePropertyOrientation] as? UInt32) ?? 1
  let o = CGImagePropertyOrientation(rawValue: raw) ?? .up
  _ = recognise(img, o, correction: true)  // warm-up, discarded
  images.append([
    "file": name, "pixelWidth": img.width, "pixelHeight": img.height, "exifOrientation": Int(raw),
    "languageCorrectionOff": recognise(img, o, correction: false),
    "languageCorrectionOn": recognise(img, o, correction: true),
  ])
  FileHandle.standardError.write("done \(name)\n".data(using: .utf8)!)
}

let root: [String: Any] = [
  "tool": "scripts/vision-ocr-check-device-photos.swift",
  "evidence": "Photos taken by the app camera on a physical iPhone 17, recognised later by Apple Vision on the Mac (macOS). NOT recognition on the phone, NOT live camera, NOT speed on the phone.",
  "os": ProcessInfo.processInfo.operatingSystemVersionString,
  "recognitionLevel": "accurate",
  "requestedLanguages": ["de-DE", "en-US"],
  "boxOrigin": "top-left, normalised 0..1 in the upright (EXIF-corrected) image",
  "images": images,
]
let data = try JSONSerialization.data(withJSONObject: root, options: [.prettyPrinted, .sortedKeys])
FileHandle.standardOutput.write(data)
FileHandle.standardOutput.write("\n".data(using: .utf8)!)
