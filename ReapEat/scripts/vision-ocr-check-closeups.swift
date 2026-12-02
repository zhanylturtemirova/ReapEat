// Feasibility check, step 2: Apple Vision text recognition on camera close-ups, run on the Mac.
// Usage (from ReapEat/):
//   swiftc -O scripts/vision-ocr-check-closeups.swift -o /tmp/vision-ocr-closeups
//   /tmp/vision-ocr-closeups docs/feasibility/ocr-samples > docs/feasibility/vision-ocr-raw-closeups-2026-11-30.json
// Variants:
//   A  original pixels, EXIF orientation passed to Vision
//   B  long side 960 px, JPEG quality 0.5 (imitates the messenger copies). Skipped for files already <= 1280 px
//   C  generic preprocessing, identical for every image: grayscale, then contrast stretch
//      from the 1st to the 99th percentile of the grayscale histogram, at original resolution
//   D  MANUAL upper bound: a hand-chosen crop (see `manualCrops`). The app will not do this
// Prints JSON (text only, no image data). Evidence level: Mac, not the iOS app, not a device.
// Originals are only read.

import Foundation
import Vision
import CoreGraphics
import CoreImage
import ImageIO
import UniformTypeIdentifiers

// Hand-chosen crops for variant D: normalised rectangle (x, y, w, h) in the UPRIGHT image
// (after EXIF orientation), origin top-left. Filled in after A to C were read.
let manualCrops: [String: (Double, Double, Double, Double)] = [:]

let ciContext = CIContext()

struct Loaded {
  let image: CGImage  // raw pixels, not rotated
  let orientation: CGImagePropertyOrientation
}

func load(_ url: URL) -> Loaded? {
  guard let src = CGImageSourceCreateWithURL(url as CFURL, nil),
    let img = CGImageSourceCreateImageAtIndex(src, 0, nil) else { return nil }
  let props = CGImageSourceCopyPropertiesAtIndex(src, 0, nil) as? [CFString: Any]
  let raw = (props?[kCGImagePropertyOrientation] as? UInt32) ?? 1
  return Loaded(image: img, orientation: CGImagePropertyOrientation(rawValue: raw) ?? .up)
}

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
    lines.append(["text": top.string, "confidence": Double(top.confidence)])
  }
  var out: [String: Any] = ["elapsedMs": (ms * 10).rounded() / 10, "lines": lines]
  if let e = failure { out["error"] = e }
  return out
}

func both(_ image: CGImage, _ o: CGImagePropertyOrientation) -> [String: Any] {
  _ = recognise(image, o, correction: true)  // warm-up, discarded
  return [
    "languageCorrectionOn": recognise(image, o, correction: true),
    "languageCorrectionOff": recognise(image, o, correction: false),
  ]
}

// B: downscale (no rotation applied, orientation is passed separately) and JPEG q 0.5 round trip
func variantB(_ l: Loaded) -> CGImage? {
  guard let thumb = scaled(l.image, longSide: 960) else { return nil }
  let data = NSMutableData()
  guard let dest = CGImageDestinationCreateWithData(data, UTType.jpeg.identifier as CFString, 1, nil) else { return nil }
  CGImageDestinationAddImage(dest, thumb, [kCGImageDestinationLossyCompressionQuality: 0.5] as CFDictionary)
  guard CGImageDestinationFinalize(dest),
    let src = CGImageSourceCreateWithData(data as CFData, nil) else { return nil }
  return CGImageSourceCreateImageAtIndex(src, 0, nil)
}

func scaled(_ img: CGImage, longSide: Int) -> CGImage? {
  let w = img.width, h = img.height
  let f = Double(longSide) / Double(max(w, h))
  let nw = max(1, Int((Double(w) * f).rounded())), nh = max(1, Int((Double(h) * f).rounded()))
  guard let ctx = CGContext(data: nil, width: nw, height: nh, bitsPerComponent: 8, bytesPerRow: 0,
    space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return nil }
  ctx.interpolationQuality = .high
  ctx.draw(img, in: CGRect(x: 0, y: 0, width: nw, height: nh))
  return ctx.makeImage()
}

// C: grayscale, then stretch the 1st..99th percentile to 0..1. Same recipe for every image.
func variantC(_ img: CGImage) -> (CGImage, [String: Double])? {
  guard let small = scaled(img, longSide: 256),
    let g = CGContext(data: nil, width: small.width, height: small.height, bitsPerComponent: 8, bytesPerRow: 0,
      space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue) else { return nil }
  g.draw(small, in: CGRect(x: 0, y: 0, width: small.width, height: small.height))
  guard let p = g.data else { return nil }
  let n = small.width * small.height, bpr = g.bytesPerRow
  var hist = [Int](repeating: 0, count: 256)
  for y in 0..<small.height { for x in 0..<small.width { hist[Int(p.load(fromByteOffset: y * bpr + x, as: UInt8.self))] += 1 } }
  func pct(_ q: Double) -> Int { var acc = 0; for i in 0..<256 { acc += hist[i]; if Double(acc) >= q * Double(n) { return i } }; return 255 }
  let lo = Double(pct(0.01)) / 255, hi = max(Double(pct(0.99)) / 255, lo + 0.05)
  let scale = 1.0 / (hi - lo), bias = -lo * scale
  let ci = CIImage(cgImage: img)
  let gray = ci.applyingFilter("CIColorControls", parameters: [kCIInputSaturationKey: 0.0])
  let stretched = gray.applyingFilter("CIColorMatrix", parameters: [
    "inputRVector": CIVector(x: scale, y: 0, z: 0, w: 0),
    "inputGVector": CIVector(x: 0, y: scale, z: 0, w: 0),
    "inputBVector": CIVector(x: 0, y: 0, z: scale, w: 0),
    "inputBiasVector": CIVector(x: bias, y: bias, z: bias, w: 0),
  ])
  guard let out = ciContext.createCGImage(stretched, from: ci.extent) else { return nil }
  return (out, ["p1": lo, "p99": hi])
}

// D: crop in upright coordinates (origin top-left), converted to raw pixel coordinates.
func variantD(_ l: Loaded, _ r: (Double, Double, Double, Double)) -> CGImage? {
  let W = Double(l.image.width), H = Double(l.image.height)
  var rect: CGRect
  switch l.orientation {
  case .right:  // raw pixels rotated 90 degrees clockwise to display. upright (u,v) -> raw (v, 1-u)
    rect = CGRect(x: r.1 * W, y: (1 - r.0 - r.2) * H, width: r.3 * W, height: r.2 * H)
  case .up:
    rect = CGRect(x: r.0 * W, y: r.1 * H, width: r.2 * W, height: r.3 * H)
  default:
    return nil
  }
  return l.image.cropping(to: rect.integral)
}

let dir = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "docs/feasibility/ocr-samples"
let dirURL = URL(fileURLWithPath: dir)
let names = ((try? FileManager.default.contentsOfDirectory(atPath: dir)) ?? [])
  .filter { let l = $0.lowercased(); return l.hasSuffix(".heic") || l.hasSuffix(".jpeg") || l.hasSuffix(".jpg") }
  .sorted()

var images: [[String: Any]] = []
for name in names {
  guard let l = load(dirURL.appendingPathComponent(name)) else {
    images.append(["file": name, "error": "could not load image"]); continue
  }
  var entry: [String: Any] = [
    "file": name, "pixelWidth": l.image.width, "pixelHeight": l.image.height,
    "exifOrientation": Int(l.orientation.rawValue),
  ]
  var variants: [String: Any] = [:]
  variants["A_original"] = both(l.image, l.orientation)
  if max(l.image.width, l.image.height) > 1280, let b = variantB(l) {
    var v = both(b, l.orientation); v["pixelSize"] = "\(b.width)x\(b.height)"
    variants["B_960_jpeg_q0.5"] = v
  }
  if let (c, stats) = variantC(l.image) {
    var v = both(c, l.orientation); v["histogramPercentiles"] = stats
    variants["C_gray_stretch"] = v
  }
  if let r = manualCrops[name], let d = variantD(l, r) {
    var v = both(d, l.orientation); v["label"] = "MANUAL crop, upper bound only"; v["cropUpright"] = [r.0, r.1, r.2, r.3]
    variants["D_manual_crop"] = v
  }
  entry["variants"] = variants
  images.append(entry)
  FileHandle.standardError.write("done \(name)\n".data(using: .utf8)!)
}

let root: [String: Any] = [
  "tool": "scripts/vision-ocr-check-closeups.swift",
  "os": ProcessInfo.processInfo.operatingSystemVersionString,
  "recognitionLevel": "accurate",
  "requestedLanguages": ["de-DE", "en-US"],
  "note": "Mac only. Timings are per request after one discarded warm-up run per variant. They say nothing about an iPhone.",
  "images": images,
]
let data = try JSONSerialization.data(withJSONObject: root, options: [.prettyPrinted, .sortedKeys])
FileHandle.standardOutput.write(data)
FileHandle.standardOutput.write("\n".data(using: .utf8)!)
