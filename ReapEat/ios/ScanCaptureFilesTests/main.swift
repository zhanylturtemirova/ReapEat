import Foundation

// macOS test of ios/ReapEat/ScanCaptureFiles.swift (the same source file, compiled with swiftc). It works only inside a
// fresh folder under the system temp directory and deletes that folder at the end. Prints PASS/FAIL lines, no paths.
var failures = 0
func check(_ ok: Bool, _ name: String) {
  print(ok ? "PASS" : "FAIL", name)
  if !ok { failures += 1 }
}

let fm = FileManager.default
let base = fm.temporaryDirectory.appendingPathComponent("ReapEatScanTest-" + UUID().uuidString, isDirectory: true)
try! fm.createDirectory(at: base, withIntermediateDirectories: true)
defer { try? fm.removeItem(at: base) }

func write(_ url: URL) { try! Data([0xFF, 0xD8, 0xFF]).write(to: url) }
func exists(_ url: URL) -> Bool { fm.fileExists(atPath: url.path) }

let dirPath = try! ScanCaptureFiles.ensureFolder(base: base)
let dir = URL(fileURLWithPath: dirPath, isDirectory: true)
check(exists(dir), "the scanner folder is created")
check((try? ScanCaptureFiles.ensureFolder(base: base)) == dirPath, "creating it again is harmless")

// 1. our capture, as file:// and as a bare path
let capture = dir.appendingPathComponent(UUID().uuidString + ".jpg")
write(capture)
check(ScanCaptureFiles.remove(uri: "file://" + capture.path, base: base), "a capture in the folder is removed (file://)")
check(!exists(capture), "the capture is gone")
check(!ScanCaptureFiles.remove(uri: "file://" + capture.path, base: base), "removing it again returns false (idempotent)")
let capture2 = dir.appendingPathComponent(UUID().uuidString + ".jpg")
write(capture2)
check(ScanCaptureFiles.remove(uri: capture2.path, base: base), "a capture is removed (bare path)")

// 2. files that must survive
let outside = base.appendingPathComponent(UUID().uuidString + ".jpg")
write(outside)
check(!ScanCaptureFiles.remove(uri: "file://" + outside.path, base: base), "a capture-named file OUTSIDE the folder is kept")
check(exists(outside), "the outside file still exists")

let userName = dir.appendingPathComponent("IMG_0001.JPG")
write(userName)
check(!ScanCaptureFiles.remove(uri: userName.path, base: base), "a non-capture name inside the folder is kept")
check(exists(userName), "it still exists")

let lower = dir.appendingPathComponent(UUID().uuidString.lowercased() + ".jpg")
write(lower)
check(!ScanCaptureFiles.remove(uri: lower.path, base: base), "a lower-case UUID name is not a VisionCamera capture: kept")

let png = dir.appendingPathComponent(UUID().uuidString + ".png")
write(png)
check(!ScanCaptureFiles.remove(uri: png.path, base: base), "another extension is kept")

let sub = dir.appendingPathComponent("nested", isDirectory: true)
try! fm.createDirectory(at: sub, withIntermediateDirectories: true)
let nested = sub.appendingPathComponent(UUID().uuidString + ".jpg")
write(nested)
check(!ScanCaptureFiles.remove(uri: nested.path, base: base), "a capture in a SUB-folder is kept")
check(exists(nested), "it still exists")

let folderNamedLikeCapture = dir.appendingPathComponent(UUID().uuidString + ".jpg", isDirectory: true)
try! fm.createDirectory(at: folderNamedLikeCapture, withIntermediateDirectories: true)
check(!ScanCaptureFiles.remove(uri: folderNamedLikeCapture.path, base: base), "a folder is never removed")
check(exists(folderNamedLikeCapture), "the folder still exists")
check(!ScanCaptureFiles.remove(uri: dir.path, base: base), "the scanner folder itself is never removed")
check(exists(dir), "the scanner folder still exists")

// 3. tricks: .., links
let dotdot = dir.path + "/../" + outside.lastPathComponent
check(!ScanCaptureFiles.remove(uri: dotdot, base: base), "a path that leaves the folder with .. is refused")
check(exists(outside), "the outside file survives the .. path")

let target = base.appendingPathComponent(UUID().uuidString + ".jpg")
write(target)
let link = dir.appendingPathComponent(UUID().uuidString + ".jpg")
try! fm.createSymbolicLink(at: link, withDestinationURL: target)
check(!ScanCaptureFiles.remove(uri: link.path, base: base), "a link inside the folder is refused")
check(exists(target), "the link's target outside the folder survives")

// a folder that is itself a link to somewhere else
let otherBase = base.appendingPathComponent("other", isDirectory: true)
try! fm.createDirectory(at: otherBase, withIntermediateDirectories: true)
let realElsewhere = base.appendingPathComponent("elsewhere", isDirectory: true)
try! fm.createDirectory(at: realElsewhere, withIntermediateDirectories: true)
try! fm.createSymbolicLink(
  at: otherBase.appendingPathComponent(ScanCaptureFiles.folderName), withDestinationURL: realElsewhere)
let victim = realElsewhere.appendingPathComponent(UUID().uuidString + ".jpg")
write(victim)
check(
  !ScanCaptureFiles.remove(
    uri: otherBase.appendingPathComponent(ScanCaptureFiles.folderName).appendingPathComponent(victim.lastPathComponent).path,
    base: otherBase), "a scanner folder that is a link is refused")
check(exists(victim), "the file behind the linked folder survives")

// 4. not a local file
check(!ScanCaptureFiles.remove(uri: "https://example.com/" + UUID().uuidString + ".jpg", base: base), "a web URL is refused")
check(!ScanCaptureFiles.remove(uri: "relative/" + UUID().uuidString + ".jpg", base: base), "a relative path is refused")
check(!ScanCaptureFiles.remove(uri: "", base: base), "an empty string is refused")

print(failures == 0 ? "ALL PASSED" : "\(failures) FAILED")
exit(failures == 0 ? 0 : 1)
