/**
 * SEC-02A: lifetime of the scanner's temporary photos, through the real screens (Add by photo and the Cook scan), the
 * real ScanFlow state machine and the real ScanCameraView. Replaced: the camera module (a mock that writes a
 * `<UUID>.jpg` name into the folder it is given, like VisionCamera) and the native scanner-file module (records which
 * photos it is asked to remove). The native folder check itself is tested on macOS by scripts/test-scan-capture-files.sh.
 * Proves: removal after the LAST use on success, on failure, on cancel and on leaving; no removal while a photo is still
 * shown or still being read by OCR; idempotence; and that photos the scanner did not take are never removed.
 */
import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import AddProductScreen from '../AddProductScreen';
import CookScanScreen from '../CookScanScreen';
import { ThemeProvider } from '../../theme/ThemeContext';
import {
  NativeTextRecognitionAdapter,
  RecognitionAdapter,
  RecognizedLine,
} from '../../integrations/recognition';
import { CameraAccess } from '../../integrations/camera/cameraAccess';
import {
  isClaimedScanCapture,
  releaseScanCapture,
  setScanCaptureNativeForTests,
} from '../../integrations/recognition/scanCaptures';
import { Ingredient, TextRecognitionError } from '../../types';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('../../integrations/recognition/TextRecognizer', () => ({
  ...jest.requireActual('../../integrations/recognition/TextRecognizer'),
  isRunningOnSimulator: () => true,
}));

// Camera: writes a capture name into the folder it is given (VisionCamera: `<UUID>.jpg`), or into its default place.
let mockSeq = 0;
const mockTakePhotoOptions: Array<Record<string, unknown>> = [];
let mockHoldPhoto: Promise<void> | null = null;
jest.mock('react-native-vision-camera', () => {
  const R = require('react');
  const { View } = require('react-native');
  const Camera = R.forwardRef((_props: unknown, ref: unknown) => {
    R.useImperativeHandle(ref, () => ({
      takePhoto: async (opts: Record<string, unknown>) => {
        mockTakePhotoOptions.push(opts);
        if (mockHoldPhoto) {
          await mockHoldPhoto;
        }
        mockSeq += 1;
        const name = `00000000-0000-4000-8000-${String(mockSeq).padStart(12, '0')}.jpg`;
        return { path: `${(opts.path as string | undefined) ?? '/camera-default-tmp'}/${name}` };
      },
    }));
    return R.createElement(View, { testID: 'mock-camera' });
  });
  Camera.getCameraPermissionStatus = () => 'granted';
  Camera.requestCameraPermission = async () => 'granted';
  return { Camera, useCameraDevice: () => ({ id: 'mock-back' }) };
});

const mockStatements: Array<{ sql: string; params: unknown[] }> = [];
jest.mock('../../storage/db', () => ({
  getDatabase: jest.fn(async () => ({
    transaction: async (fn: (tx: unknown) => void) => {
      fn({ executeSql: (sql: string, params: unknown[] = []) => { mockStatements.push({ sql, params }); } });
    },
    executeSql: async (sql: string, params: unknown[] = []) => {
      mockStatements.push({ sql, params });
      return [{ rows: { length: 0, item: () => undefined } }];
    },
  })),
  closeDatabase: jest.fn(),
}));

const FOLDER = '/app-sandbox/tmp/ReapEatScan';
const NOW = new Date(2026, 10, 30, 12, 0, 0);
const GRANTED: CameraAccess = { ensurePermission: async () => 'granted' };
const LABEL_LINES: RecognizedLine[] = [
  { text: 'Schmelzkäse Eckerl Mix', confidence: 1, box: { x: 0.2, y: 0.3, width: 0.5, height: 0.08 } },
  { text: '200 g', confidence: 1 },
];
const DATE_LINES: RecognizedLine[] = [{ text: 'Mindestens haltbar bis 05.04.2027', confidence: 1 }];

let removeCalls: string[] = [];
const native = {
  scanCaptureDirectory: jest.fn(async () => FOLDER),
  removeScanCapture: jest.fn(async (uri: string) => {
    removeCalls.push(uri);
    return true;
  }),
};

/** OCR whose answer the test controls: `open()` lets every pending call finish. */
function controllableOcr(lines: (uri: string) => RecognizedLine[] | Error = uri => (/1\.jpg$/.test(uri) ? LABEL_LINES : DATE_LINES)) {
  const waiting: Array<() => void> = [];
  let gated = false;
  const calls: string[] = [];
  const adapter: RecognitionAdapter = new NativeTextRecognitionAdapter(
    {
      recognizeText: async uri => {
        calls.push(uri);
        if (gated) {
          await new Promise<void>(r => waiting.push(r));
        }
        const out = lines(uri);
        if (out instanceof Error) {
          throw out;
        }
        return out;
      },
    },
    () => NOW,
  );
  return {
    adapter,
    calls,
    gate: () => { gated = true; },
    open: async () => {
      gated = false;
      await act(async () => {
        while (waiting.length) {
          waiting.shift()!();
        }
      });
    },
  };
}

const pressAsync = async (id: string) => {
  await act(async () => { fireEvent.press(screen.getByTestId(id)); });
};
const photo = (n: number) => `file://${FOLDER}/00000000-0000-4000-8000-${String(n).padStart(12, '0')}.jpg`;

async function take() {
  await pressAsync('take-photo');
  await screen.findByTestId('scan-preview');
}
async function startAddScan(recognition: RecognitionAdapter) {
  const onSaved = jest.fn();
  const onCancel = jest.fn();
  const view = render(
    <ThemeProvider>
      <AddProductScreen onSaved={onSaved} onCancel={onCancel} camera={GRANTED} recognition={recognition} />
    </ThemeProvider>,
  );
  await pressAsync('scan-button');
  await screen.findByTestId('scan-step-label');
  return { onSaved, onCancel, view };
}
/** Label photo 1 and date photo 2, then recognition. */
async function labelAndDate() {
  await take();
  await pressAsync('use-photo');
  await screen.findByTestId('scan-step-date');
  await take();
  await pressAsync('use-photo');
}

let consoleCalls: unknown[][] = [];
beforeEach(() => {
  mockSeq = 0;
  mockTakePhotoOptions.length = 0;
  mockHoldPhoto = null;
  mockStatements.length = 0;
  removeCalls = [];
  native.scanCaptureDirectory.mockClear();
  native.removeScanCapture.mockClear();
  setScanCaptureNativeForTests(native);
  consoleCalls = [];
  for (const m of ['log', 'info', 'warn', 'error', 'debug'] as const) {
    jest.spyOn(console, m).mockImplementation((...args: unknown[]) => { consoleCalls.push(args); });
  }
});
afterEach(() => {
  // No path or file name of a scanner photo is ever written to the console.
  const text = consoleCalls.map(c => c.map(String).join(' ')).join('\n');
  expect(text).not.toContain('ReapEatScan');
  expect(text).not.toMatch(/00000000-0000-4000-8000-\d{12}\.jpg/);
  jest.restoreAllMocks();
  setScanCaptureNativeForTests(null);
});

describe('the camera writes into the scanner folder', () => {
  it('asks the native module for the folder and passes it to takePhoto', async () => {
    await startAddScan(controllableOcr().adapter);
    await take();
    expect(native.scanCaptureDirectory).toHaveBeenCalledTimes(1);
    expect(mockTakePhotoOptions[0]).toEqual({ flash: 'off', path: FOLDER });
    expect(isClaimedScanCapture(photo(1))).toBe(true);
  });

  it('without the folder (native module missing) the photo is not claimed and never removed', async () => {
    setScanCaptureNativeForTests({});
    const { onCancel } = await startAddScan(controllableOcr().adapter);
    await take();
    expect(mockTakePhotoOptions[0]).toEqual({ flash: 'off' });
    await pressAsync('retake-photo');
    await pressAsync('scan-back');
    expect(onCancel).not.toHaveBeenCalled();
    expect(removeCalls).toEqual([]);
  });
});

describe('Add by photo', () => {
  it('success: the date photo goes after OCR, the label photo stays while shown and goes when the screen goes', async () => {
    const ocr = controllableOcr();
    const { onSaved, view } = await startAddScan(ocr.adapter);
    await labelAndDate();
    await screen.findByTestId('product-draft-screen');
    expect(ocr.calls).toEqual([photo(1), photo(2)]);
    expect(removeCalls).toEqual([photo(2)]); // only OCR read the date photo
    expect(screen.getByTestId('draft-photo')).toBeTruthy(); // the label photo is on screen: not removed
    fireEvent.changeText(screen.getByTestId('draft-quantity'), '200');
    // The user confirms the scanned date: pick it, then its type (the review screen asks for both).
    const chip = screen.queryAllByTestId(/^date-chip-/)[0];
    if (chip) {
      fireEvent.press(chip);
    }
    if (screen.queryByTestId('date-choice-bestbefore')) {
      fireEvent.press(screen.getByTestId('date-choice-bestbefore'));
    }
    expect(screen.getByTestId('save-button').props.accessibilityState.disabled).toBe(false);
    await pressAsync('save-button');
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    // The saved product does not keep the photo.
    expect(JSON.stringify(mockStatements)).not.toContain('ReapEatScan');
    expect(removeCalls).toEqual([photo(2)]);
    view.unmount(); // the caller closes the screen after a save
    expect(removeCalls).toEqual([photo(2), photo(1)]);
  });

  it('cancel on the review screen removes the label photo once', async () => {
    const { onCancel, view } = await startAddScan(controllableOcr().adapter);
    await labelAndDate();
    await screen.findByTestId('product-draft-screen');
    await pressAsync('cancel-button');
    if (screen.queryByTestId('discard')) {
      await pressAsync('discard'); // asked only when the draft was edited
    }
    expect(onCancel).toHaveBeenCalled();
    view.unmount();
    expect(removeCalls.sort()).toEqual([photo(1), photo(2)].sort());
    // A second release of the same photo does nothing.
    expect(await releaseScanCapture(photo(1))).toBe(false);
    expect(native.removeScanCapture).toHaveBeenCalledTimes(2);
  });

  it('retake removes the dropped photo at once; the kept one is not touched', async () => {
    await startAddScan(controllableOcr().adapter);
    await take();
    await pressAsync('retake-photo');
    expect(removeCalls).toEqual([photo(1)]);
    await take();
    await pressAsync('use-photo');
    await screen.findByTestId('scan-step-date');
    expect(removeCalls).toEqual([photo(1)]);
  });

  it('OCR failure: photos are kept for Retry; Start over and leaving remove them', async () => {
    let fail = true;
    const ocr = controllableOcr(uri =>
      fail ? new TextRecognitionError('E_VISION_FAILED', 'Vision failed') : /1\.jpg$/.test(uri) ? LABEL_LINES : DATE_LINES,
    );
    const { view } = await startAddScan(ocr.adapter);
    await labelAndDate();
    await screen.findByTestId('scan-retry');
    expect(removeCalls).toEqual([]); // Retry needs the same photos
    fail = false;
    await pressAsync('scan-retry');
    await screen.findByTestId('product-draft-screen');
    // The failed run stopped at the label photo; the retry read both.
    expect(ocr.calls).toEqual([photo(1), photo(1), photo(2)]);
    expect(removeCalls).toEqual([photo(2)]);
    view.unmount();
    expect(removeCalls).toEqual([photo(2), photo(1)]);
  });

  it('no text found, then "Take new photos" removes both photos', async () => {
    const ocr = controllableOcr(() => []);
    await startAddScan(ocr.adapter);
    await labelAndDate();
    await screen.findByTestId('scan-restart');
    await pressAsync('scan-restart');
    expect(removeCalls.sort()).toEqual([photo(1), photo(2)].sort());
  });

  it('OCR failure then "Enter it by hand" removes both photos', async () => {
    const ocr = controllableOcr(() => new TextRecognitionError('E_VISION_FAILED', 'Vision failed'));
    await startAddScan(ocr.adapter);
    await labelAndDate();
    await screen.findByTestId('scan-retry');
    await pressAsync('enter-by-hand');
    await screen.findByTestId('add-product-screen');
    expect(removeCalls.sort()).toEqual([photo(1), photo(2)].sort());
  });

  it('Back while OCR still runs: nothing is removed until OCR has finished, then both go and the result is ignored', async () => {
    const ocr = controllableOcr();
    ocr.gate();
    await startAddScan(ocr.adapter);
    await labelAndDate();
    await screen.findByTestId('scan-recognising');
    await pressAsync('scan-back');
    await screen.findByTestId('add-product-screen');
    expect(removeCalls).toEqual([]); // the file is still being read
    await ocr.open();
    await waitFor(() => expect(removeCalls.sort()).toEqual([photo(1), photo(2)].sort()));
    expect(screen.queryByTestId('product-draft-screen')).toBeNull(); // the late result is not used
  });

  it('the whole screen closes while OCR still runs: the same, removal after OCR', async () => {
    const ocr = controllableOcr();
    ocr.gate();
    const { view } = await startAddScan(ocr.adapter);
    await labelAndDate();
    await screen.findByTestId('scan-recognising');
    view.unmount();
    expect(removeCalls).toEqual([]);
    await ocr.open();
    await waitFor(() => expect(removeCalls.sort()).toEqual([photo(1), photo(2)].sort()));
  });

  it('a photo that arrives after the camera screen went away is removed, not lost', async () => {
    let finish!: () => void;
    mockHoldPhoto = new Promise<void>(r => { finish = r; });
    await startAddScan(controllableOcr().adapter);
    await act(async () => { fireEvent.press(screen.getByTestId('take-photo')); });
    await pressAsync('scan-back');
    await screen.findByTestId('add-product-screen');
    await act(async () => { finish(); });
    await waitFor(() => expect(removeCalls).toEqual([photo(1)]));
  });

  it('a development sample photo (not taken by the scanner) is never removed', async () => {
    const g = globalThis as unknown as { __DEV__: boolean };
    expect(g.__DEV__).toBe(true);
    const { view } = await startAddScan(controllableOcr(() => LABEL_LINES).adapter);
    // A sample is handed to the flow like a capture, but it was never claimed.
    const sample = 'file:///Users/someone/Pictures/IMG_3304.jpg';
    expect(isClaimedScanCapture(sample)).toBe(false);
    expect(await releaseScanCapture(sample)).toBe(false);
    view.unmount();
    expect(removeCalls).toEqual([]);
    expect(native.removeScanCapture).not.toHaveBeenCalled();
  });
});

describe('Cook scan', () => {
  const cheeseLot: Ingredient = {
    id: 'cheese', name: 'Schmelzkäse Eckerl Mix', quantity: 200, unit: 'g',
    expiryDate: new Date(2027, 3, 5, 12), dateType: 'bestbefore', manufactureDate: null, isSample: false,
  };

  function renderCook(recognition: RecognitionAdapter) {
    const onDone = jest.fn();
    const onExit = jest.fn();
    const view = render(
      <ThemeProvider>
        <CookScanScreen
          now={NOW}
          onSelect={jest.fn()}
          readInventory={async () => [cheeseLot]}
          camera={GRANTED}
          recognition={recognition}
          onDone={onDone}
          onExit={onExit}
          onAddIt={jest.fn()}
        />
      </ThemeProvider>,
    );
    return { onDone, onExit, view };
  }

  it('the label photo stays while the result shows it and goes when the screen goes', async () => {
    const { onDone, view } = renderCook(controllableOcr(() => LABEL_LINES).adapter);
    await screen.findByTestId('scan-step-label');
    await take();
    await pressAsync('use-photo');
    await screen.findByTestId('scan-step-date');
    await pressAsync('skip-date');
    await screen.findByTestId('scan-proposal');
    expect(removeCalls).toEqual([]);
    await pressAsync('proposal-yes');
    await screen.findByTestId('scan-result');
    expect(removeCalls).toEqual([]); // shown on the result (photo overlay)
    await pressAsync('scan-done');
    expect(onDone).toHaveBeenCalledWith('cheese');
    view.unmount();
    expect(removeCalls).toEqual([photo(1)]);
  });

  it('leaving the Cook scan during the capture step removes the photo', async () => {
    const { view } = renderCook(controllableOcr().adapter);
    await screen.findByTestId('scan-step-label');
    await take();
    view.unmount();
    expect(removeCalls).toEqual([photo(1)]);
  });
});

describe('release is safe', () => {
  it('a failing or missing native remover never throws and never retries the same photo', async () => {
    const failing = { scanCaptureDirectory: async () => FOLDER, removeScanCapture: jest.fn(async () => { throw new Error('io'); }) };
    setScanCaptureNativeForTests(failing);
    const { view } = await startAddScan(controllableOcr().adapter);
    await take();
    view.unmount();
    await act(async () => {});
    expect(failing.removeScanCapture).toHaveBeenCalledTimes(1);
    expect(await releaseScanCapture(photo(1))).toBe(false);
    expect(failing.removeScanCapture).toHaveBeenCalledTimes(1);
  });
});
