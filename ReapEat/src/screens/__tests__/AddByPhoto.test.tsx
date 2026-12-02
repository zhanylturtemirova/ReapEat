/**
 * Add by photo: Add Product -> ScanFlow -> S04 -> Inventory, in Jest.
 * What is real: the screens, hooks, ScanFlow state machine, the pure date rules, the real
 * InventoryService on a recording fake database, the real RecognitionAdapter and extractor.
 * What is replaced: the camera module (mock Camera that "takes" queued photo ids, and mock
 * permission statics), and the text recognizer (RECORDED REAL Apple Vision lines from the author's
 * photos, Mac output). This proves wiring and rules. It proves nothing about the camera, the
 * permission dialog, the simulator or a phone.
 */
import React from 'react';
import { Linking } from 'react-native';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import AddProductScreen from '../AddProductScreen';
import { ThemeProvider } from '../../theme/ThemeContext';
import {
  NativeTextRecognitionAdapter,
  RecognitionAdapter,
  RecognizedLine,
  TextRecognizer,
} from '../../integrations/recognition';
import { CameraAccess } from '../../integrations/camera/cameraAccess';
import {
  RecognitionTimeoutError,
  TextRecognizerUnavailableError,
} from '../../types';
import {
  PAIRS,
  RecordedRecognizer,
} from '../../testSupport/recordedRecognizer';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

// The developer sample button needs __DEV__ AND the simulator answer from the native module.
// Jest answers "simulator" here; DevSamplePicker.test.tsx covers the hidden cases.
jest.mock('../../integrations/recognition/TextRecognizer', () => ({
  ...jest.requireActual('../../integrations/recognition/TextRecognizer'),
  isRunningOnSimulator: () => true,
}));

let mockPhotoQueue: string[] = [];
let mockStatus = 'not-determined';
let mockCameraModuleLoads = 0;
const mockRequestPermission = jest.fn(async () => 'granted');
jest.mock('react-native-vision-camera', () => {
  mockCameraModuleLoads += 1;
  const R = require('react');
  const { View } = require('react-native');
  const Camera = R.forwardRef((_props: unknown, ref: unknown) => {
    R.useImperativeHandle(ref, () => ({
      takePhoto: async () => ({ path: mockPhotoQueue.shift() }),
    }));
    return R.createElement(View, { testID: 'mock-camera' });
  });
  Camera.getCameraPermissionStatus = () => mockStatus;
  Camera.requestCameraPermission = () => mockRequestPermission();
  return { Camera, useCameraDevice: () => ({ id: 'mock-back' }) };
});

const mockStatements: Array<{ sql: string; params: unknown[] }> = [];
jest.mock('../../storage/db', () => ({
  getDatabase: jest.fn(async () => ({
    transaction: async (fn: (tx: unknown) => void) => {
      fn({
        executeSql: (sql: string, params: unknown[] = []) => {
          mockStatements.push({ sql, params });
        },
      });
    },
    executeSql: async (sql: string, params: unknown[] = []) => {
      mockStatements.push({ sql, params });
      return [{ rows: { length: 0, item: () => undefined } }];
    },
  })),
  closeDatabase: jest.fn(),
}));

const NOW = new Date(2026, 10, 30, 12, 0, 0);
const GRANTED: CameraAccess = { ensurePermission: async () => 'granted' };
const inserts = () =>
  mockStatements.filter(s => /INSERT OR REPLACE INTO ingredients/i.test(s.sql));
const noon = (y: number, m: number, d: number) =>
  Math.floor(new Date(y, m - 1, d, 12).getTime() / 1000);

function recorded() {
  const recognizer = new RecordedRecognizer();
  return {
    recognizer,
    adapter: new NativeTextRecognitionAdapter(recognizer, () => NOW),
  };
}

function adapterOf(
  lines: (uri: string) => RecognizedLine[],
): RecognitionAdapter {
  const recognizer: TextRecognizer = {
    recognizeText: async uri => lines(uri),
  };
  return new NativeTextRecognitionAdapter(recognizer, () => NOW);
}

function setup(
  props: {
    camera?: CameraAccess;
    recognition?: RecognitionAdapter;
  } = {},
) {
  const onSaved = jest.fn();
  const onCancel = jest.fn();
  render(
    <ThemeProvider>
      <AddProductScreen
        onSaved={onSaved}
        onCancel={onCancel}
        camera={props.camera ?? GRANTED}
        recognition={props.recognition}
      />
    </ThemeProvider>,
  );
  return { onSaved, onCancel };
}

const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const pressAsync = async (id: string) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(id));
  });
};
const type = (id: string, text: string) =>
  fireEvent.changeText(screen.getByTestId(id), text);
const saveDisabled = () =>
  screen.getByTestId('save-button').props.accessibilityState.disabled === true;

/** Takes one photo with the mocked camera and accepts it. */
async function takeAndUse(id: string) {
  mockPhotoQueue.push(id);
  await pressAsync('take-photo');
  await screen.findByTestId('scan-preview');
  await pressAsync('use-photo');
}

async function scanTo(
  pair: { label: string; date: string } | { label: string },
  opts: { skip?: boolean } = {},
) {
  await pressAsync('scan-button');
  await screen.findByTestId('scan-step-label');
  await takeAndUse(pair.label);
  await screen.findByTestId('scan-step-date');
  if ('date' in pair && !opts.skip) {
    await takeAndUse(pair.date);
  } else {
    await pressAsync('skip-date');
  }
  await screen.findByTestId('product-draft-screen');
}

beforeEach(() => {
  mockStatements.length = 0;
  mockPhotoQueue = [];
  mockStatus = 'not-determined';
  mockCameraModuleLoads = 0;
  mockRequestPermission.mockClear();
  jest.restoreAllMocks();
});

describe('permission', () => {
  it('is never requested on mount; the camera module is not even loaded', () => {
    render(
      <ThemeProvider>
        <AddProductScreen onSaved={jest.fn()} onCancel={jest.fn()} />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('scan-button')).toBeTruthy();
    expect(mockRequestPermission).not.toHaveBeenCalled();
    expect(mockCameraModuleLoads).toBe(0);
  });

  it('is requested exactly when the user taps Scan with camera', async () => {
    render(
      <ThemeProvider>
        <AddProductScreen onSaved={jest.fn()} onCancel={jest.fn()} />
      </ThemeProvider>,
    );
    await pressAsync('scan-button');
    await screen.findByTestId('scan-step-label');
    expect(mockRequestPermission).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Photograph the package name')).toBeTruthy();
  });

  it('already granted: no second prompt', async () => {
    mockStatus = 'granted';
    render(
      <ThemeProvider>
        <AddProductScreen onSaved={jest.fn()} onCancel={jest.fn()} />
      </ThemeProvider>,
    );
    await pressAsync('scan-button');
    await screen.findByTestId('scan-step-label');
    expect(mockRequestPermission).not.toHaveBeenCalled();
  });
});

describe('permission denied path (real camera access over mocked statics)', () => {
  function renderReal() {
    const onSaved = jest.fn();
    const onCancel = jest.fn();
    render(
      <ThemeProvider>
        <AddProductScreen onSaved={onSaved} onCancel={onCancel} />
      </ThemeProvider>,
    );
    return { onSaved, onCancel };
  }

  it('shows the explanation, Open Settings and the hand-entry alternative; nothing is blocked', async () => {
    mockStatus = 'denied';
    const openSettings = jest
      .spyOn(Linking, 'openSettings')
      .mockResolvedValue(undefined);
    const { onSaved } = renderReal();
    await pressAsync('scan-button');
    await screen.findByTestId('scan-blocked');
    expect(screen.getByText(/turned off for Reap & Eat/)).toBeTruthy();
    expect(mockRequestPermission).not.toHaveBeenCalled(); // iOS asks once only
    press('open-settings');
    expect(openSettings).toHaveBeenCalledTimes(1);

    press('enter-by-hand');
    expect(screen.getByTestId('add-product-screen')).toBeTruthy();
    type('draft-name', 'Rice');
    type('draft-quantity', '500');
    expect(saveDisabled()).toBe(false);
    await pressAsync('save-button');
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(inserts()).toHaveLength(1);
  });

  it('denied after the prompt gives the same state', async () => {
    mockRequestPermission.mockResolvedValueOnce('denied');
    renderReal();
    await pressAsync('scan-button');
    await screen.findByTestId('scan-blocked');
    expect(mockRequestPermission).toHaveBeenCalledTimes(1);
  });

  it('restricted explains that the app cannot ask', async () => {
    mockStatus = 'restricted';
    renderReal();
    await pressAsync('scan-button');
    await screen.findByTestId('scan-blocked');
    expect(screen.getByText(/restricted on this device/)).toBeTruthy();
  });

  it('an unavailable camera module has no Open Settings and no fake grant', async () => {
    setup({
      camera: { ensurePermission: async () => 'unavailable' },
    });
    await pressAsync('scan-button');
    await screen.findByTestId('scan-blocked');
    expect(screen.queryByTestId('open-settings')).toBeNull();
    expect(screen.getByText(/not available in this build/)).toBeTruthy();
    expect(screen.getByTestId('enter-by-hand')).toBeTruthy();
  });
});

describe('capture steps', () => {
  it('step 1, step 2 with the hold-close hint, Retake, then Use', async () => {
    const { adapter } = recorded();
    setup({ recognition: adapter });
    await pressAsync('scan-button');
    await screen.findByTestId('scan-step-label');
    expect(screen.getByText('Photograph the package name')).toBeTruthy();
    expect(screen.queryByTestId('skip-date')).toBeNull();

    mockPhotoQueue.push('17.52.58');
    await pressAsync('take-photo');
    await screen.findByTestId('scan-preview');
    await pressAsync('retake-photo');
    expect(screen.getByTestId('take-photo')).toBeTruthy();
    await takeAndUse('17.53.02');

    await screen.findByTestId('scan-step-date');
    expect(
      screen.getByText('Photograph the date text (optional)'),
    ).toBeTruthy();
    expect(screen.getByText(/Hold the date close and sharp/)).toBeTruthy();
    expect(screen.getByTestId('skip-date')).toBeTruthy();
  });

  it('Skip recognises the label photo alone and invents no date', async () => {
    const { adapter, recognizer } = recorded();
    setup({ recognition: adapter });
    await scanTo({ label: '17.53.02' });
    expect(recognizer.calls).toEqual(['17.53.02']);
    expect(screen.getByTestId('draft-name').props.value).toBe(
      'SCHMELZKASE ECKERLMiX',
    ); // joined title block, changed by design 2026-12-01
    expect(screen.queryByTestId('date-review')).toBeNull();
    expect(screen.queryByTestId('draft-expiry-group')).toBeNull();
    expect(inserts()).toHaveLength(0);
  });

  it('Back from a capture step returns to the manual form', async () => {
    const { adapter } = recorded();
    const { onCancel } = setup({ recognition: adapter });
    await pressAsync('scan-button');
    await screen.findByTestId('scan-step-label');
    press('scan-back');
    expect(screen.getByTestId('add-product-screen')).toBeTruthy();
    expect(onCancel).not.toHaveBeenCalled();
    expect(inserts()).toHaveLength(0);
  });
});

describe('recognition progress and errors', () => {
  it('shows progress, and Back cancels: a late answer is ignored', async () => {
    let resolve: (l: RecognizedLine[]) => void = () => {};
    const slow = new NativeTextRecognitionAdapter(
      {
        recognizeText: () =>
          new Promise<RecognizedLine[]>(r => {
            resolve = r;
          }),
      },
      () => NOW,
    );
    setup({ recognition: slow });
    await pressAsync('scan-button');
    await screen.findByTestId('scan-step-label');
    await takeAndUse('a');
    await screen.findByTestId('scan-step-date');
    await pressAsync('skip-date');
    expect(screen.getByTestId('scan-recognising')).toBeTruthy();
    expect(screen.getByText('Reading the label…')).toBeTruthy();

    press('scan-back');
    expect(screen.getByTestId('add-product-screen')).toBeTruthy();
    await act(async () => {
      resolve([
        {
          text: 'Milk',
          confidence: 1,
          box: { x: 0.2, y: 0.3, width: 0.5, height: 0.08 },
        },
      ]);
    });
    expect(screen.queryByTestId('product-draft-screen')).toBeNull();
    expect(inserts()).toHaveLength(0);
  });

  const failing = (err: Error | null, lines: RecognizedLine[] = []) =>
    new NativeTextRecognitionAdapter(
      {
        recognizeText: async () => {
          if (err) {
            throw err;
          }
          return lines;
        },
      },
      () => NOW,
    );

  it.each([
    ['noText', null, 'No text found'],
    [
      'unavailable',
      new TextRecognizerUnavailableError(),
      'Text reading is not available',
    ],
    ['timeout', new RecognitionTimeoutError(), 'took too long'],
  ] as const)(
    '%s: explicit message and "Enter it by hand" with the Inventory unchanged',
    async (kind, err, text) => {
      setup({ recognition: failing(err) });
      await pressAsync('scan-button');
      await screen.findByTestId('scan-step-label');
      await takeAndUse('a');
      await screen.findByTestId('scan-step-date');
      await pressAsync('skip-date');
      await screen.findByTestId(`scan-error-${kind}`);
      expect(screen.getByText(new RegExp(text, 'i'))).toBeTruthy();
      expect(screen.queryByTestId('product-draft-screen')).toBeNull();
      press('enter-by-hand');
      expect(screen.getByTestId('add-product-screen')).toBeTruthy();
      expect(inserts()).toHaveLength(0);
    },
  );

  it('timeout offers a retry that runs the same photos again', async () => {
    let calls = 0;
    const flaky = new NativeTextRecognitionAdapter(
      {
        recognizeText: async () => {
          calls += 1;
          if (calls === 1) {
            throw new RecognitionTimeoutError();
          }
          return [
            {
              text: 'Milk',
              confidence: 1,
              box: { x: 0.2, y: 0.3, width: 0.5, height: 0.08 },
            },
          ];
        },
      },
      () => NOW,
    );
    setup({ recognition: flaky });
    await pressAsync('scan-button');
    await screen.findByTestId('scan-step-label');
    await takeAndUse('a');
    await screen.findByTestId('scan-step-date');
    await pressAsync('skip-date');
    await screen.findByTestId('scan-error-timeout');
    await pressAsync('scan-retry');
    await screen.findByTestId('product-draft-screen');
    expect(screen.getByTestId('draft-name').props.value).toBe('Milk');
  });

  it('no text offers new photos from step 1', async () => {
    setup({ recognition: failing(null) });
    await pressAsync('scan-button');
    await screen.findByTestId('scan-step-label');
    await takeAndUse('a');
    await screen.findByTestId('scan-step-date');
    await pressAsync('skip-date');
    await screen.findByTestId('scan-error-noText');
    press('scan-restart');
    expect(screen.getByTestId('scan-step-label')).toBeTruthy();
  });
});

describe('S04 review on recorded real lines', () => {
  it('cheese: only recognised values; the found date forces the type choice', async () => {
    const { adapter } = recorded();
    const { onSaved } = setup({ recognition: adapter });
    await scanTo(PAIRS.cheese);

    expect(screen.getByTestId('draft-photo')).toBeTruthy();
    expect(screen.getByTestId('draft-name').props.value).toBe(
      'SCHMELZKASE ECKERLMiX',
    ); // joined title block, changed by design 2026-12-01
    expect(screen.getByTestId('draft-quantity').props.value).toBe('250');
    expect(screen.getByTestId('draft-unit').props.value).toBe('g');
    expect(
      screen.getByTestId('draft-datetype-unknown').props.accessibilityState
        .selected,
    ).toBe(true);
    expect(screen.queryByTestId('draft-expiry-group')).toBeNull();
    expect(screen.getByTestId('draft-manufacture-day').props.value).toBe('');
    expect(
      screen.getByText('We found 27.03.2027. Is this Use by or Best before?'),
    ).toBeTruthy();
    for (const c of ['useby', 'bestbefore', 'discard']) {
      expect(screen.getByTestId(`date-choice-${c}`)).toBeTruthy();
    }
    expect(
      screen.getByText('This is not an expiry date (discard)'),
    ).toBeTruthy();
    expect(saveDisabled()).toBe(true);
    expect(screen.getByTestId('date-undecided')).toBeTruthy();

    // Pressing a disabled Save does nothing.
    await pressAsync('save-button');
    expect(inserts()).toHaveLength(0);

    press('date-choice-useby');
    expect(saveDisabled()).toBe(false);
    expect(screen.getByTestId('draft-expiry-day').props.value).toBe('27');
    expect(screen.getByTestId('draft-expiry-month').props.value).toBe('03');
    expect(screen.getByTestId('draft-expiry-year').props.value).toBe('2027');

    await pressAsync('save-button');
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(inserts()).toHaveLength(1);
    const [id, name, quantity, unit, expiry, manufacture, dateType, isSample] =
      inserts()[0].params as [
        string,
        string,
        number,
        string,
        number,
        number | null,
        string,
        number,
      ];
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
    expect([name, quantity, unit, dateType, isSample]).toEqual([
      'SCHMELZKASE ECKERLMiX', // joined title block, changed by design 2026-12-01
      250,
      'g',
      'useby',
      0,
    ]);
    expect(expiry).toBe(noon(2027, 3, 27));
    expect(manufacture).toBeNull();
  });

  it('discard saves a lot without a date and types nothing', async () => {
    const { adapter } = recorded();
    const { onSaved } = setup({ recognition: adapter });
    await scanTo(PAIRS.jar);
    expect(
      screen.getByText('We found 29 10 2028. Is this Use by or Best before?'),
    ).toBeTruthy();
    expect(saveDisabled()).toBe(true);
    press('date-choice-discard');
    expect(screen.getByTestId('date-discarded')).toBeTruthy();
    expect(screen.queryByTestId('draft-expiry-group')).toBeNull();
    expect(saveDisabled()).toBe(false);
    await pressAsync('save-button');
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(inserts()).toHaveLength(1);
    const params = inserts()[0].params as unknown[];
    expect(params[1]).toBe('TOMATENSAUCE');
    expect(params[2]).toBe(330);
    expect(params[3]).toBe('ml');
    expect(params[4]).toBeNull(); // expiry_date
    expect(params[5]).toBeNull(); // manufacture_date
    expect(params[6]).toBe('unknown');
  });

  it('milk: ambiguous date leaves Expiry empty, shows chips, Save waits for a choice', async () => {
    const { adapter } = recorded();
    const { onSaved } = setup({ recognition: adapter });
    await scanTo(PAIRS.milk);
    expect(screen.getByTestId('draft-name').props.value).toBe('Vollmilch');
    expect(screen.getByTestId('draft-quantity').props.value).toBe('');
    expect(screen.getByTestId('date-ambiguous')).toBeTruthy();
    expect(
      screen.getByText('Printed: 13.12.26 (Date type not printed)'),
    ).toBeTruthy();
    expect(screen.getByTestId('date-chip-0-0')).toBeTruthy();
    expect(screen.getByText('13 Dec 2026')).toBeTruthy();
    expect(screen.getByTestId('type-a-date')).toBeTruthy();
    expect(screen.queryByTestId('draft-expiry-group')).toBeNull();

    type('draft-quantity', '1');
    type('draft-unit', 'l');
    expect(saveDisabled()).toBe(true);

    press('date-chip-0-0');
    // Still nothing typed: the chip asks for the type first.
    expect(screen.queryByTestId('draft-expiry-group')).toBeNull();
    expect(saveDisabled()).toBe(true);
    expect(screen.getByText(/You picked 13 Dec 2026/)).toBeTruthy();
    press('date-choice-bestbefore');
    expect(saveDisabled()).toBe(false);
    expect(screen.getByTestId('draft-expiry-day').props.value).toBe('13');
    await pressAsync('save-button');
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    const params = inserts()[0].params as unknown[];
    expect(params[4]).toBe(noon(2026, 12, 13));
    expect(params[6]).toBe('bestbefore');
  });

  it('"Type a date" unblocks Save and the user types the date himself', async () => {
    const { adapter } = recorded();
    setup({ recognition: adapter });
    await scanTo(PAIRS.milk);
    type('draft-quantity', '1');
    press('type-a-date');
    expect(saveDisabled()).toBe(false);
    expect(screen.getByTestId('type-date-note')).toBeTruthy();
    press('draft-datetype-useby');
    expect(saveDisabled()).toBe(true); // a type without a typed date still blocks Save
    type('draft-expiry-day', '14');
    type('draft-expiry-month', '12');
    type('draft-expiry-year', '2026');
    expect(saveDisabled()).toBe(false);
  });

  it('"None of these" is an explicit no-date choice', async () => {
    const { adapter } = recorded();
    const { onSaved } = setup({ recognition: adapter });
    await scanTo(PAIRS.milk);
    type('draft-quantity', '1');
    press('no-date');
    expect(saveDisabled()).toBe(false);
    await pressAsync('save-button');
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect((inserts()[0].params as unknown[])[4]).toBeNull();
  });

  it('two quick taps on Save write one lot', async () => {
    const { adapter } = recorded();
    const { onSaved } = setup({ recognition: adapter });
    await scanTo(PAIRS.cheese);
    press('date-choice-bestbefore');
    await act(async () => {
      fireEvent.press(screen.getByTestId('save-button'));
      fireEvent.press(screen.getByTestId('save-button'));
    });
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(inserts()).toHaveLength(1);
  });
});

describe('S04 review on injected lines', () => {
  const adapterFor = (label: RecognizedLine[], date: RecognizedLine[] = []) =>
    adapterOf(uri => (uri.endsWith('d') ? date : label));

  it('a manufacture date goes only to Manufacture_Date and needs no decision', async () => {
    const { onSaved } = setup({
      recognition: adapterFor(
        [
          {
            text: 'Milk',
            confidence: 1,
            box: { x: 0.2, y: 0.3, width: 0.5, height: 0.08 },
          },
          { text: '1 l', confidence: 1 },
        ],
        [{ text: 'MFG 13/03/2026', confidence: 1 }],
      ),
    });
    await scanTo({ label: 'l', date: 'd' });
    expect(screen.queryByTestId('date-review')).toBeNull();
    expect(screen.getByTestId('draft-manufacture-day').props.value).toBe('13');
    expect(screen.queryByTestId('draft-expiry-group')).toBeNull();
    expect(saveDisabled()).toBe(false);
    await pressAsync('save-button');
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    const params = inserts()[0].params as unknown[];
    expect(params[4]).toBeNull();
    expect(params[5]).toBe(noon(2026, 3, 13));
    expect(params[6]).toBe('unknown');
  });

  it('a Use by keyword date is prefilled and saved with its type', async () => {
    const { onSaved } = setup({
      recognition: adapterFor(
        [
          {
            text: 'Milk',
            confidence: 1,
            box: { x: 0.2, y: 0.3, width: 0.5, height: 0.08 },
          },
          { text: '1 l', confidence: 1 },
        ],
        [{ text: 'USE BY 12 MAY 2027', confidence: 1 }],
      ),
    });
    await scanTo({ label: 'l', date: 'd' });
    expect(screen.getByTestId('draft-expiry-year').props.value).toBe('2027');
    await pressAsync('save-button');
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect((inserts()[0].params as unknown[])[6]).toBe('useby');
  });

  it('low-confidence fields get "Check this"; editing removes it', async () => {
    setup({
      recognition: adapterFor([
        {
          text: 'Vollmilch',
          confidence: 0.5,
          box: { x: 0.2, y: 0.3, width: 0.5, height: 0.08 },
        },
        { text: 'e 500 ml', confidence: 0.3 },
      ]),
    });
    await scanTo({ label: 'l' }, { skip: true });
    expect(screen.getByTestId('check-name')).toBeTruthy();
    expect(screen.getByTestId('check-quantity')).toBeTruthy();
    type('draft-quantity', '1');
    expect(screen.queryByTestId('check-quantity')).toBeNull();
    expect(screen.getByTestId('check-name')).toBeTruthy();
  });

  it('confident fields have no marker', async () => {
    setup({
      recognition: adapterFor([
        {
          text: 'Milk',
          confidence: 1,
          box: { x: 0.2, y: 0.3, width: 0.5, height: 0.08 },
        },
        { text: '1 l', confidence: 1 },
      ]),
    });
    await scanTo({ label: 'l' }, { skip: true });
    expect(screen.queryByTestId('check-name')).toBeNull();
    expect(screen.queryByTestId('check-quantity')).toBeNull();
  });

  it('two quantities become chips and leave the quantity empty', async () => {
    setup({
      recognition: adapterFor([
        {
          text: 'Tomatensauce',
          confidence: 1,
          box: { x: 0.2, y: 0.3, width: 0.5, height: 0.08 },
        },
        { text: '350 g e/330 ml', confidence: 1 },
      ]),
    });
    await scanTo({ label: 'l' }, { skip: true });
    expect(screen.getByTestId('draft-quantity').props.value).toBe('');
    expect(screen.getByTestId('quantity-chips')).toBeTruthy();
    press('qty-chip-1');
    const q = screen.getByTestId('draft-quantity').props.value;
    const u = screen.getByTestId('draft-unit').props.value;
    expect(['350 g', '330 ml']).toContain(`${q} ${u}`);
    expect(saveDisabled()).toBe(false);
  });

  it('name chips fill only the name', async () => {
    setup({
      recognition: adapterFor([
        {
          text: 'Vollmilch',
          confidence: 1,
          box: { x: 0.2, y: 0.3, width: 0.5, height: 0.08 },
        },
        {
          text: 'Latte intero',
          confidence: 1,
          box: { x: 0.2, y: 0.5, width: 0.3, height: 0.03 },
        },
        { text: '1 l', confidence: 1 },
      ]),
    });
    await scanTo({ label: 'l' }, { skip: true });
    const chips = screen.getByTestId('name-chips');
    expect(chips).toBeTruthy();
    press('name-chip-1');
    expect(screen.getByTestId('draft-quantity').props.value).toBe('1');
    expect(screen.getByTestId('draft-name').props.value).not.toBe('');
  });
});

describe('cancel and back', () => {
  it('Cancel on an untouched review writes nothing and leaves', async () => {
    const { adapter } = recorded();
    const { onCancel, onSaved } = setup({ recognition: adapter });
    await scanTo(PAIRS.cheese);
    press('cancel-button');
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onSaved).not.toHaveBeenCalled();
    expect(inserts()).toHaveLength(0);
  });

  it('with unsaved edits Back asks first; Keep editing stays, Discard leaves; no write', async () => {
    const { adapter } = recorded();
    const { onCancel } = setup({ recognition: adapter });
    await scanTo(PAIRS.cheese);
    press('date-choice-useby');
    press('draft-back');
    expect(screen.getByTestId('discard-panel')).toBeTruthy();
    expect(onCancel).not.toHaveBeenCalled();
    press('keep-editing');
    expect(screen.queryByTestId('discard-panel')).toBeNull();
    press('draft-back');
    press('discard');
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(inserts()).toHaveLength(0);
  });
});

describe('development sample source', () => {
  const g = globalThis as unknown as { __DEV__: boolean };

  it('is absent when __DEV__ is false', async () => {
    const before = g.__DEV__;
    g.__DEV__ = false;
    try {
      setup({
        camera: { ensurePermission: async () => 'denied' },
      });
      await pressAsync('scan-button');
      await screen.findByTestId('scan-blocked');
      expect(screen.queryByTestId('dev-sample-box')).toBeNull();
      expect(screen.queryByTestId('dev-sample-toggle')).toBeNull();
      expect(screen.queryByText(/sample photo/i)).toBeNull();
    } finally {
      g.__DEV__ = before;
    }
  });

  it('is labelled honestly and feeds the same capture steps when __DEV__ is true', async () => {
    expect(g.__DEV__).toBe(true);
    const seen: string[] = [];
    const adapter = new NativeTextRecognitionAdapter(
      {
        recognizeText: async uri => {
          seen.push(uri);
          return [
            {
              text: 'Schmelzkase',
              confidence: 1,
              box: { x: 0.2, y: 0.3, width: 0.5, height: 0.08 },
            },
            { text: '250 g', confidence: 1 },
          ];
        },
      },
      () => NOW,
    );
    setup({
      camera: { ensurePermission: async () => 'denied' },
      recognition: adapter,
    });
    await pressAsync('scan-button');
    await screen.findByTestId('scan-blocked');
    expect(
      screen.getByText('Developer: use a sample photo from this Mac'),
    ).toBeTruthy();
    expect(screen.getByText(/Sample photos, not the camera/)).toBeTruthy();
    press('dev-sample-toggle');
    // 11 sample files are listed
    expect(screen.getAllByTestId(/^dev-sample-(photo_|IMG_)/)).toHaveLength(11);
    press('dev-sample-photo_2026-11-30 17.53.02.jpeg');
    await screen.findByTestId('scan-preview');
    expect(screen.getByTestId('scan-step-label')).toBeTruthy();
    await pressAsync('use-photo');
    await screen.findByTestId('scan-step-date');
    expect(screen.queryByTestId('mock-camera')).toBeNull(); // no live camera in sample mode
    await pressAsync('skip-date');
    await screen.findByTestId('product-draft-screen');
    // The recognizer received the absolute path of the sample file, not a camera file.
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatch(
      /^\/.*ocr-samples\/photo_2026-11-30 17\.53\.02\.jpeg$/,
    );
  });
});
