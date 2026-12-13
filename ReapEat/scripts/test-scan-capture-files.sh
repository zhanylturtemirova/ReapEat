#!/bin/sh
# SEC-02A: compiles ios/ReapEat/ScanCaptureFiles.swift (the real source) with a macOS test and runs it.
# Local only: no simulator, no signing, no network. The test works in a fresh temp folder and removes it.
set -eu
here="$(cd "$(dirname "$0")/.." && pwd)"
out="$(mktemp -d)"
xcrun swiftc -O "$here/ios/ReapEat/ScanCaptureFiles.swift" "$here/ios/ScanCaptureFilesTests/main.swift" -o "$out/scan-capture-test"
"$out/scan-capture-test"
