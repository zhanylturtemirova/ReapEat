import Foundation

/// The scanner's own photo area (SEC-02A): `<app tmp>/ReapEatScan`. The scan camera asks VisionCamera to write its
/// captures here (TakePhotoOptions `path`), so a capture is a `<UUID>.jpg` directly inside this folder.
/// `remove` deletes ONLY such a file: a regular file (not a link, not a folder), named like a VisionCamera capture,
/// directly inside this folder, after `..` and links are resolved. Anything else (a user photo, a sample photo, a file
/// elsewhere in tmp or the cache, the folder itself) is left alone and `false` is returned. It never throws and never
/// logs: paths and file metadata are not written anywhere.
/// Foundation only, so the same file is compiled by a macOS test (`scripts/test-scan-capture-files.sh`).
enum ScanCaptureFiles {
  static let folderName = "ReapEatScan"

  // VisionCamera names a capture `UUID().uuidString + ".jpg"` (FileUtils.createRandomFileName).
  private static let captureName = try! NSRegularExpression(
    pattern: "^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}\\.jpg$")

  static func folder(base: URL = FileManager.default.temporaryDirectory) -> URL {
    return base.appendingPathComponent(folderName, isDirectory: true)
  }

  /// Creates the folder when it is missing and returns its path (no `file://`).
  static func ensureFolder(base: URL = FileManager.default.temporaryDirectory) throws -> String {
    let dir = folder(base: base)
    try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    return dir.path
  }

  /// True when a file was removed. Removing a file that is already gone returns false (idempotent).
  static func remove(uri: String, base: URL = FileManager.default.temporaryDirectory) -> Bool {
    guard let url = fileURL(from: uri) else { return false }
    let dir = folder(base: base)
    // The folder itself must be a real folder, not a link to somewhere else.
    guard let dirValues = try? dir.resourceValues(forKeys: [.isDirectoryKey, .isSymbolicLinkKey]),
      dirValues.isDirectory == true, dirValues.isSymbolicLink != true
    else { return false }
    // The file must be a regular file, not a link (a link could point outside the folder).
    guard let values = try? url.resourceValues(forKeys: [.isRegularFileKey, .isSymbolicLinkKey]),
      values.isRegularFile == true, values.isSymbolicLink != true
    else { return false }
    let file = url.standardizedFileURL.resolvingSymlinksInPath()
    let resolvedDir = dir.standardizedFileURL.resolvingSymlinksInPath()
    guard file.deletingLastPathComponent().path == resolvedDir.path else { return false }
    let name = file.lastPathComponent
    guard captureName.firstMatch(in: name, range: NSRange(name.startIndex..., in: name)) != nil else {
      return false
    }
    do {
      try FileManager.default.removeItem(at: file)
      return true
    } catch {
      return false
    }
  }

  /// `file:///...` or an absolute path; anything else is not a local file.
  static func fileURL(from uri: String) -> URL? {
    if uri.hasPrefix("file://") {
      return URL(string: uri).map { URL(fileURLWithPath: $0.path) }
    }
    if uri.hasPrefix("/") { return URL(fileURLWithPath: uri) }
    return nil
  }
}
