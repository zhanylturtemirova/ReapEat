/**
 * SEC-02A: the claim registry of scanner photos (scanCaptures.ts) with a fake native module.
 */
import {
  claimScanCapture,
  isClaimedScanCapture,
  releaseScanCapture,
  scanCaptureFolder,
  setScanCaptureNativeForTests,
} from '../scanCaptures';

const URI = 'file:///sandbox/tmp/ReapEatScan/00000000-0000-4000-8000-000000000001.jpg';

afterEach(() => setScanCaptureNativeForTests(null));

describe('folder', () => {
  it('returns the absolute folder path from the native module and asks only once', async () => {
    const dir = jest.fn(async () => '/sandbox/tmp/ReapEatScan');
    setScanCaptureNativeForTests({ scanCaptureDirectory: dir });
    expect(await scanCaptureFolder()).toBe('/sandbox/tmp/ReapEatScan');
    expect(await scanCaptureFolder()).toBe('/sandbox/tmp/ReapEatScan');
    expect(dir).toHaveBeenCalledTimes(1);
  });

  it('a relative or non-string answer is not used as a folder', async () => {
    for (const answer of ['relative/ReapEatScan', '', 42 as unknown as string]) {
      setScanCaptureNativeForTests({ scanCaptureDirectory: async () => answer });
      expect(await scanCaptureFolder()).toBeNull();
    }
  });

  it('a failed lookup gives null and is tried again next time', async () => {
    const dir = jest.fn().mockRejectedValueOnce(new Error('no')).mockResolvedValueOnce('/sandbox/tmp/ReapEatScan');
    setScanCaptureNativeForTests({ scanCaptureDirectory: dir });
    expect(await scanCaptureFolder()).toBeNull();
    await Promise.resolve();
    expect(await scanCaptureFolder()).toBe('/sandbox/tmp/ReapEatScan');
    expect(dir).toHaveBeenCalledTimes(2);
  });

  it('without the native module there is no folder', async () => {
    setScanCaptureNativeForTests({});
    expect(await scanCaptureFolder()).toBeNull();
  });
});

describe('release', () => {
  it('only a claimed photo reaches the native remover, once', async () => {
    const remove = jest.fn(async () => true);
    setScanCaptureNativeForTests({ removeScanCapture: remove });
    expect(await releaseScanCapture(URI)).toBe(false); // not claimed
    expect(remove).not.toHaveBeenCalled();
    claimScanCapture(URI);
    expect(isClaimedScanCapture(URI)).toBe(true);
    expect(await releaseScanCapture(URI)).toBe(true);
    expect(isClaimedScanCapture(URI)).toBe(false);
    expect(await releaseScanCapture(URI)).toBe(false); // idempotent
    expect(remove).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith(URI);
  });

  it('null, undefined and empty are ignored', async () => {
    const remove = jest.fn(async () => true);
    setScanCaptureNativeForTests({ removeScanCapture: remove });
    expect(await releaseScanCapture(null)).toBe(false);
    expect(await releaseScanCapture(undefined)).toBe(false);
    expect(await releaseScanCapture('')).toBe(false);
    expect(remove).not.toHaveBeenCalled();
  });

  it('a native refusal or error is reported as false and never thrown', async () => {
    setScanCaptureNativeForTests({ removeScanCapture: async () => false });
    claimScanCapture(URI);
    expect(await releaseScanCapture(URI)).toBe(false);
    setScanCaptureNativeForTests({ removeScanCapture: async () => { throw new Error('io'); } });
    claimScanCapture(URI);
    await expect(releaseScanCapture(URI)).resolves.toBe(false);
  });

  it('without the native remover nothing happens and the claim is dropped', async () => {
    setScanCaptureNativeForTests({});
    claimScanCapture(URI);
    expect(await releaseScanCapture(URI)).toBe(false);
    expect(isClaimedScanCapture(URI)).toBe(false);
  });
});
