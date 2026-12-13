/**
 * Lifetime of the scanner's own photo files (SEC-02A). The scan camera writes each capture into the scanner folder
 * (`<app tmp>/ReapEatScan`, asked from the native module) and CLAIMS the returned path here. Only a claimed path is
 * ever sent to the native remover, and the native side (ios/ReapEat/ScanCaptureFiles.swift) checks again that it is a
 * capture file directly inside that folder. So a user photo, a development sample photo, any other file, a folder or
 * the cache is never removed.
 *
 * `releaseScanCapture` is idempotent: the first call removes the claim and asks for the file to be removed, later calls
 * do nothing. It never throws and never logs (no path, no metadata). Without the native module (Jest, a build without
 * it) nothing is claimed and nothing is removed.
 */
import { NativeModules } from 'react-native';

export interface ScanCaptureNative {
  scanCaptureDirectory?: () => Promise<string>;
  removeScanCapture?: (uri: string) => Promise<boolean>;
}

const defaultNative = (): ScanCaptureNative | undefined =>
  NativeModules.ReapEatTextRecognizer as ScanCaptureNative | undefined;

let getNative: () => ScanCaptureNative | undefined = defaultNative;
const claimed = new Set<string>();
let folder: Promise<string | null> | null = null;

/**
 * The scanner folder as a plain path for TakePhotoOptions `path`, or null when the native module cannot provide it
 * (then the camera keeps its default location and the photo is NOT claimed).
 */
export function scanCaptureFolder(): Promise<string | null> {
  if (folder === null) {
    const native = getNative();
    folder =
      native && typeof native.scanCaptureDirectory === 'function'
        ? native.scanCaptureDirectory().then(
            p => (typeof p === 'string' && p.startsWith('/') ? p : null),
            () => null,
          )
        : Promise.resolve(null);
    // A failed lookup is retried next time instead of being cached.
    folder.then(p => {
      if (p === null) {
        folder = null;
      }
    });
  }
  return folder;
}

/** Marks a photo as written by the scanner into its folder. Only such photos are ever removed. */
export function claimScanCapture(uri: string): void {
  claimed.add(uri);
}

export function isClaimedScanCapture(uri: string): boolean {
  return claimed.has(uri);
}

/** Removes a claimed capture. Returns true when the native side removed a file. Safe to call many times. */
export async function releaseScanCapture(uri: string | null | undefined): Promise<boolean> {
  if (!uri || !claimed.delete(uri)) {
    return false;
  }
  const native = getNative();
  if (!native || typeof native.removeScanCapture !== 'function') {
    return false;
  }
  try {
    return (await native.removeScanCapture(uri)) === true;
  } catch {
    return false;
  }
}

/** Tests only: replace the native module and forget all claims. */
export function setScanCaptureNativeForTests(native: ScanCaptureNative | undefined | null): void {
  getNative = native === null ? defaultNative : () => native;
  claimed.clear();
  folder = null;
}
