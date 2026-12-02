/**
 * Cook scan (S13/S14, tasks 40 and 41) in Jest.
 * Real: CookScanScreen, ScanFlow state machine, the extractor and DateParser, ProductMatcher,
 * the Date_Rules_Module, useCookSelection, PhotoGhostOverlay.
 * Replaced: the camera module (a mock Camera that "takes" queued photo ids), the text recognizer
 * (RECORDED REAL Apple Vision lines from the author's photos, Mac output), the inventory (an
 * in-memory list) and InventoryService (every write method throws if called).
 * This proves wiring and rules. It proves nothing about the camera, a permission dialog, the
 * simulator or a phone.
 */
import React, { useState } from 'react';
import { Pressable, Text } from 'react-native';
import {
  act,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react-native';
import CookScanScreen, { CookScanScreenProps } from '../CookScanScreen';
import { ThemeProvider } from '../../theme/ThemeContext';
import { useCookSelection } from '../../state/useCookSelection';
import {
  NativeTextRecognitionAdapter,
  RecognitionAdapter,
  RecognizedLine,
  TextRecognizer,
} from '../../integrations/recognition';
import { CameraAccess } from '../../integrations/camera/cameraAccess';
import { InventoryService } from '../../storage/InventoryService';
import {
  Ingredient,
  RecognitionTimeoutError,
  RecognizedProductDraft,
  TextRecognizerUnavailableError,
} from '../../types';
import {
  PAIRS,
  RecordedRecognizer,
} from '../../testSupport/recordedRecognizer';
import {
  BEST_BEFORE_PASSED_NOTE,
  USE_BY_PASSED_NOTE,
} from '../../domain/nearDate';
import { dateDiffersText } from '../../components/DateReviewSheet';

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
jest.mock('react-native-vision-camera', () => {
  const R = require('react');
  const { View } = require('react-native');
  const Camera = R.forwardRef((_props: unknown, ref: unknown) => {
    R.useImperativeHandle(ref, () => ({
      takePhoto: async () => ({ path: mockPhotoQueue.shift() }),
    }));
    return R.createElement(View, { testID: 'mock-camera' });
  });
  Camera.getCameraPermissionStatus = () => 'granted';
  Camera.requestCameraPermission = async () => 'granted';
  return { Camera, useCameraDevice: () => ({ id: 'mock-back' }) };
});

jest.mock('../../storage/InventoryService', () => {
  const boom = (name: string) =>
    jest.fn(() => {
      throw new Error(`InventoryService.${name} must not be called by a scan`);
    });
  return {
    InventoryService: {
      allIngredients: jest.fn(async () => []),
      add: boom('add'),
      createNew: boom('createNew'),
      update: boom('update'),
      remove: boom('remove'),
      deduct: boom('deduct'),
      clearSampleIngredients: boom('clearSampleIngredients'),
    },
  };
});
const svc = InventoryService as unknown as Record<string, jest.Mock>;
const WRITES = [
  'add',
  'createNew',
  'update',
  'remove',
  'deduct',
  'clearSampleIngredients',
];

const NOW = new Date(2026, 10, 30, 12, 0, 0);
const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);
const GRANTED: CameraAccess = { ensurePermission: async () => 'granted' };

let seq = 0;
function lot(over: Partial<Ingredient>): Ingredient {
  seq += 1;
  return {
    id: `lot-${seq}`,
    name: 'Vollmilch',
    quantity: 1,
    unit: 'l',
    expiryDate: day(2026, 12, 20),
    dateType: 'useby',
    manufactureDate: null,
    isSample: false,
    ...over,
  };
}

const milkNear = () =>
  lot({ id: 'milk-near', quantity: 1, expiryDate: day(2026, 12, 1) });
const milkFar = () =>
  lot({ id: 'milk-far', quantity: 0.5, expiryDate: day(2026, 12, 20) });
const jar = () =>
  lot({
    id: 'jar',
    name: 'Deluxe Tomatensauce',
    quantity: 400,
    unit: 'g',
    dateType: 'bestbefore',
    expiryDate: day(2028, 10, 29),
  });
const jarLater = () =>
  lot({
    id: 'jar-later',
    name: 'Deluxe Tomatensauce',
    quantity: 200,
    unit: 'g',
    dateType: 'bestbefore',
    expiryDate: day(2029, 3, 1),
  });
const cheese = () =>
  lot({
    id: 'cheese',
    name: 'Schmelzkäse Eckerl Mix',
    quantity: 200,
    unit: 'g',
    dateType: 'bestbefore',
    expiryDate: day(2027, 4, 5),
  });

function recorded(): RecognitionAdapter {
  return new NativeTextRecognitionAdapter(new RecordedRecognizer(), () => NOW);
}

function adapterOf(
  lines: (uri: string) => RecognizedLine[],
): RecognitionAdapter {
  const recognizer: TextRecognizer = {
    recognizeText: async uri => lines(uri),
  };
  return new NativeTextRecognitionAdapter(recognizer, () => NOW);
}

function adapterThrowing(error: Error): RecognitionAdapter {
  return {
    recognise: async () => {
      throw error;
    },
  };
}

/** The selection lives in the caller, exactly like CookScreen. */
function SelectionHost({
  lots,
  recognition = recorded(),
  readInventory,
  callbacks,
}: {
  lots: Ingredient[];
  recognition?: RecognitionAdapter;
  readInventory?: () => Promise<Ingredient[]>;
  callbacks: Pick<CookScanScreenProps, 'onDone' | 'onExit' | 'onAddIt'>;
}) {
  const selection = useCookSelection(lots, NOW);
  const [run, setRun] = useState(0);
  return (
    <>
      <CookScanScreen
        key={run}
        now={NOW}
        onSelect={selection.add}
        readInventory={readInventory ?? (async () => lots)}
        camera={GRANTED}
        recognition={recognition}
        {...callbacks}
      />
      <Text testID="selected-ids">{selection.selectedIds.join(',')}</Text>
      <Pressable testID="rescan" onPress={() => setRun(r => r + 1)}>
        <Text>again</Text>
      </Pressable>
    </>
  );
}

function setup(
  lots: Ingredient[],
  extra: {
    recognition?: RecognitionAdapter;
    readInventory?: () => Promise<Ingredient[]>;
  } = {},
) {
  const callbacks = {
    onDone: jest.fn(),
    onExit: jest.fn(),
    onAddIt: jest.fn(),
  };
  render(
    <ThemeProvider>
      <SelectionHost lots={lots} callbacks={callbacks} {...extra} />
    </ThemeProvider>,
  );
  return callbacks;
}

const press = (id: string) => fireEvent.press(screen.getByTestId(id));
const pressAsync = async (id: string) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(id));
  });
};
const selectedIds = () =>
  screen.getByTestId('selected-ids').props.children as string;

async function takeAndUse(id: string) {
  mockPhotoQueue.push(id);
  await pressAsync('take-photo');
  await screen.findByTestId('scan-preview');
  await pressAsync('use-photo');
}

/** Drives the capture steps with the mock camera. Ends when the capture steps are done. */
async function capture(pair: { label: string; date?: string }) {
  await screen.findByTestId('scan-step-label');
  await takeAndUse(pair.label);
  await screen.findByTestId('scan-step-date');
  if (pair.date) {
    await takeAndUse(pair.date);
  } else {
    await pressAsync('skip-date');
  }
}

async function scan(pair: { label: string; date?: string }) {
  await capture(pair);
  await screen.findByTestId('name-chips');
}

beforeEach(() => {
  seq = 0;
  mockPhotoQueue = [];
  Object.values(svc).forEach(m => m.mockClear());
});

afterEach(() => {
  // No scenario in this file may reach a write method of the inventory.
  for (const w of WRITES) {
    expect(svc[w]).not.toHaveBeenCalled();
  }
});

describe('capture steps and states', () => {
  it('says the ghost appears on the photo and live tracking is not included (R26.8)', async () => {
    setup([jar()]);
    await screen.findByTestId('scan-step-label');
    expect(screen.getByTestId('scan-ghost-note').props.children).toMatch(
      /ghost appears on the photo.*Live video tracking is not part of this version/,
    );
    expect(screen.getByText('Scan a product')).toBeTruthy();
  });

  it('no text on the photos: explicit state with Choose from my list', async () => {
    const cb = setup([jar()], { recognition: adapterOf(() => []) });
    await capture({ label: 'x' });
    await screen.findByTestId('scan-error-noText');
    expect(screen.getByText('Choose from my list')).toBeTruthy();
    press('enter-by-hand');
    expect(cb.onExit).toHaveBeenCalledTimes(1);
  });

  it('module unavailable: explicit state, no guess, Choose from my list', async () => {
    setup([jar()], {
      recognition: adapterThrowing(new TextRecognizerUnavailableError()),
    });
    await capture({ label: 'x' });
    await screen.findByTestId('scan-error-unavailable');
    expect(screen.getByText('Choose from my list')).toBeTruthy();
    expect(screen.queryByText(/enter the product by hand/i)).toBeNull();
  });

  it('timeout: Try again runs the same photos again', async () => {
    let calls = 0;
    const flaky: RecognitionAdapter = {
      recognise: async input => {
        calls += 1;
        if (calls === 1) {
          throw new RecognitionTimeoutError();
        }
        return recorded().recognise(input);
      },
    };
    setup([jar()], { recognition: flaky });
    await capture(PAIRS.jar);
    await screen.findByTestId('scan-error-timeout');
    expect(screen.getByText('Choose from my list')).toBeTruthy();
    await pressAsync('scan-retry');
    await screen.findByTestId('scan-proposal');
    expect(calls).toBe(2);
  });
});

describe('none', () => {
  it('shows "No saved product matches", Choose from my list and Add it with the draft', async () => {
    const cb = setup([cheese()]);
    await scan(PAIRS.jar);
    expect(screen.getByText('No saved product matches')).toBeTruthy();
    expect(selectedIds()).toBe('');
    press('scan-choose-list');
    expect(cb.onExit).toHaveBeenCalledTimes(1);
    press('scan-add-it');
    expect(cb.onAddIt).toHaveBeenCalledTimes(1);
    const draft = cb.onAddIt.mock.calls[0][0] as RecognizedProductDraft;
    expect(draft.name).toBe('TOMATENSAUCE');
    expect(draft.photoUri).toContain(PAIRS.jar.label);
    // R25.5 is silent about selecting: nothing is selected by "Add it".
    expect(selectedIds()).toBe('');
  });

  it('a lot with no stock left is not a candidate', async () => {
    setup([{ ...jar(), quantity: 0 }]);
    await scan(PAIRS.jar);
    expect(screen.getByText('No saved product matches')).toBeTruthy();
  });
});

describe('single', () => {
  it('is a proposal with the stored values; nothing is selected until "Yes, this one"', async () => {
    const lots = [jar()];
    setup(lots);
    await scan(PAIRS.jar);
    expect(screen.getByText('Deluxe Tomatensauce')).toBeTruthy();
    expect(screen.getByText('400 g')).toBeTruthy();
    expect(screen.getByText('Best before 29 Oct')).toBeTruthy();
    expect(screen.getByText('date matches')).toBeTruthy();
    expect(selectedIds()).toBe('');
    await pressAsync('proposal-yes');
    expect(selectedIds()).toBe('jar');
  });

  it('"Not this" selects nothing and offers the other ways out', async () => {
    const cb = setup([jar()]);
    await scan(PAIRS.jar);
    press('proposal-no');
    await screen.findByTestId('scan-declined');
    expect(selectedIds()).toBe('');
    press('scan-choose-list');
    expect(cb.onExit).toHaveBeenCalled();
  });

  it('confirming shows the Scan_Result with the stored name and date, and Done returns the lot', async () => {
    const cb = setup([jar()]);
    await scan(PAIRS.jar);
    await pressAsync('proposal-yes');
    await screen.findByTestId('scan-result');
    expect(screen.getByTestId('overlay-name').props.children).toBe(
      'Deluxe Tomatensauce',
    );
    expect(screen.getByText('Best before 29 Oct')).toBeTruthy();
    // far date: no ghost
    expect(screen.queryByTestId('overlay-ghost')).toBeNull();
    expect(screen.queryByText('Date has passed')).toBeNull();
    press('scan-done');
    expect(cb.onDone).toHaveBeenCalledWith('jar');
    expect(selectedIds()).toBe('jar');
  });

  it('a second tap on "Yes" and scanning the same lot again leave one id', async () => {
    setup([jar()]);
    await scan(PAIRS.jar);
    const yes = screen.getByTestId('proposal-yes');
    await act(async () => {
      fireEvent.press(yes);
      fireEvent.press(yes);
    });
    expect(selectedIds()).toBe('jar');
    // scan the same product again (a fresh scan screen, same selection)
    await pressAsync('rescan');
    await scan(PAIRS.jar);
    await pressAsync('proposal-yes');
    expect(selectedIds()).toBe('jar');
  });
});

describe('date differs (R25.8)', () => {
  it('asks first, keeps the stored lot untouched, and Cancel selects nothing', async () => {
    const stored = cheese();
    const snapshot = JSON.parse(JSON.stringify(stored));
    setup([stored]);
    await scan(PAIRS.cheese);
    // Changed by design 2026-12-01: the suggested name is now the joined title
    // 'SCHMELZKASE ECKERLMiX'; the OCR compact word "ECKERLMiX" does not match the saved
    // "Eckerl Mix" (no fuzzy matching, Q12), so the user taps the chip 'SCHMELZKASE' first.
    await pressAsync('name-chip-SCHMELZKASE');
    expect(screen.queryByText('date matches')).toBeNull();
    await pressAsync('proposal-yes');
    await screen.findByTestId('date-review');
    expect(screen.getByTestId('date-review-text').props.children).toBe(
      'The photo shows 27 Mar 2027, your saved lot says 5 Apr 2027. Your saved date is kept and nothing is changed.',
    );
    expect(selectedIds()).toBe('');
    press('date-review-cancel');
    await screen.findByTestId('scan-declined');
    expect(selectedIds()).toBe('');
    expect(JSON.parse(JSON.stringify(stored))).toEqual(snapshot);
  });

  it('Confirm joins the lot with its STORED date; the lot is unchanged', async () => {
    const stored = cheese();
    const snapshot = JSON.parse(JSON.stringify(stored));
    setup([stored]);
    await scan(PAIRS.cheese);
    await pressAsync('name-chip-SCHMELZKASE'); // see the note in the test above
    await pressAsync('proposal-yes');
    await pressAsync('date-review-confirm');
    await screen.findByTestId('scan-result');
    expect(selectedIds()).toBe('cheese');
    expect(screen.getByText('Best before 5 Apr')).toBeTruthy();
    expect(screen.queryByText(/27 Mar/)).toBeNull();
    expect(JSON.parse(JSON.stringify(stored))).toEqual(snapshot);
  });

  it('the text helper names both dates with the year', () => {
    expect(dateDiffersText(day(2027, 3, 27), day(2028, 3, 27))).toContain(
      '27 Mar 2027, your saved lot says 27 Mar 2028',
    );
  });
});

describe('multiple', () => {
  it('lists every lot, nothing pre-selected, "date matches" lot first, the user taps the exact lot', async () => {
    // stored order puts the later lot first; the matching lot must be listed first
    setup([jarLater(), jar()]);
    await scan(PAIRS.jar);
    await screen.findByTestId('lot-picker');
    const options = screen.getAllByTestId(/^lot-option-/);
    expect(options.map(o => o.props.testID)).toEqual([
      'lot-option-jar',
      'lot-option-jar-later',
    ]);
    expect(screen.getAllByText('date matches')).toHaveLength(1);
    expect(screen.getByText('400 g')).toBeTruthy();
    expect(screen.getByText('200 g')).toBeTruthy();
    for (const o of options) {
      expect(o.props.accessibilityState.selected).toBe(false);
    }
    expect(
      screen.getByTestId('lot-confirm').props.accessibilityState.disabled,
    ).toBe(true);
    expect(selectedIds()).toBe('');

    press('lot-option-jar-later');
    expect(
      screen.getByTestId('lot-option-jar-later').props.accessibilityState
        .selected,
    ).toBe(true);
    // the scanned date (29 Oct 2028) differs from this lot (1 Mar 2029): review first
    await pressAsync('lot-confirm');
    await screen.findByTestId('date-review');
    expect(screen.getByTestId('date-review-text').props.children).toContain(
      'your saved lot says 1 Mar 2029',
    );
    await pressAsync('date-review-confirm');
    expect(selectedIds()).toBe('jar-later');
  });

  it('an ambiguous scanned date is passed as "not read": no "date matches", no review', async () => {
    setup([milkNear(), milkFar()]);
    await scan(PAIRS.milk);
    await screen.findByTestId('lot-picker');
    expect(screen.queryByText('date matches')).toBeNull();
    // stored-date order, nothing selected
    expect(
      screen.getAllByTestId(/^lot-option-/).map(o => o.props.testID),
    ).toEqual(['lot-option-milk-near', 'lot-option-milk-far']);
    press('lot-option-milk-far');
    await pressAsync('lot-confirm');
    await screen.findByTestId('scan-result');
    expect(screen.queryByTestId('date-review')).toBeNull();
    expect(selectedIds()).toBe('milk-far');
  });

  it('the near lot shows the ghost on the result, the far lot does not', async () => {
    setup([milkNear(), milkFar()]);
    await scan(PAIRS.milk);
    press('lot-option-milk-near');
    await pressAsync('lot-confirm');
    await screen.findByTestId('scan-result');
    expect(screen.getByTestId('overlay-ghost')).toBeTruthy();
    expect(screen.getByText('Use by 1 Dec')).toBeTruthy();
    expect(screen.queryByText('Date has passed')).toBeNull();
  });

  it('an expired Use by lot is listed with its note and cannot be picked', async () => {
    const expired = lot({ id: 'milk-old', expiryDate: day(2026, 11, 20) });
    setup([expired, milkFar()]);
    await scan(PAIRS.milk);
    await screen.findByTestId('lot-picker');
    expect(screen.getAllByText('Date has passed')).toHaveLength(1);
    expect(screen.getByText(USE_BY_PASSED_NOTE)).toBeTruthy();
    press('lot-option-milk-old');
    expect(
      screen.getByTestId('lot-confirm').props.accessibilityState.disabled,
    ).toBe(true);
    await pressAsync('lot-confirm');
    expect(selectedIds()).toBe('');
    expect(screen.queryByTestId('scan-result')).toBeNull();
  });
});

describe('passed dates', () => {
  it('a single expired Use by lot: note, no "Yes" button, never selected', async () => {
    const expired = lot({ id: 'milk-old', expiryDate: day(2026, 11, 20) });
    const cb = setup([expired]);
    await scan(PAIRS.milk);
    expect(screen.getByText(USE_BY_PASSED_NOTE)).toBeTruthy();
    expect(screen.queryByTestId('proposal-yes')).toBeNull();
    expect(selectedIds()).toBe('');
    press('proposal-no');
    expect(cb.onExit).toHaveBeenCalled();
  });

  it('a Use by date equal to today is not passed and can join', async () => {
    setup([lot({ id: 'milk-today', expiryDate: day(2026, 11, 30) })]);
    await scan(PAIRS.milk);
    await pressAsync('proposal-yes');
    await screen.findByTestId('scan-result');
    expect(selectedIds()).toBe('milk-today');
    expect(screen.getByTestId('overlay-ghost')).toBeTruthy();
    expect(screen.queryByText('Date has passed')).toBeNull();
  });

  it('a passed Best before lot shows the warning and may join; the result keeps the ghost and "Date has passed"', async () => {
    setup([
      lot({
        id: 'milk-bb',
        dateType: 'bestbefore',
        expiryDate: day(2026, 11, 20),
      }),
    ]);
    await scan(PAIRS.milk);
    expect(screen.getByText(BEST_BEFORE_PASSED_NOTE)).toBeTruthy();
    await pressAsync('proposal-yes');
    await screen.findByTestId('scan-result');
    expect(selectedIds()).toBe('milk-bb');
    expect(screen.getByTestId('overlay-ghost')).toBeTruthy();
    expect(screen.getAllByText('Date has passed').length).toBeGreaterThan(0);
    expect(screen.getByTestId('overlay-passed-note').props.children).toBe(
      BEST_BEFORE_PASSED_NOTE,
    );
  });
});

describe('name chips', () => {
  it('shows the recognised names; a tap re-runs the match, nothing runs on its own', async () => {
    const reader = jest.fn(async () => [
      lot({
        id: 'parmesan',
        name: 'Parmigiano Reggiano',
        quantity: 100,
        unit: 'g',
      }),
    ]);
    setup([], { readInventory: reader });
    await scan(PAIRS.jar);
    expect(screen.getByText('No saved product matches')).toBeTruthy();
    expect(reader).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('name-chip-TOMATENSAUCE')).toBeTruthy();
    expect(
      screen.getByTestId('name-chip-TOMATENSAUCE').props.accessibilityState
        .selected,
    ).toBe(true);
    await pressAsync('name-chip-Parmigiano Reggiano');
    await screen.findByTestId('scan-proposal');
    expect(reader).toHaveBeenCalledTimes(2);
    expect(
      within(screen.getByTestId('proposal-lot')).getByText(
        'Parmigiano Reggiano',
      ),
    ).toBeTruthy();
    expect(selectedIds()).toBe('');
  });

  it('no name read: says so, offers the chips and Choose from my list, and does not search', async () => {
    const real = recorded();
    const noName: RecognitionAdapter = {
      recognise: async input => ({
        ...(await real.recognise(input)),
        name: null,
      }),
    };
    const reader = jest.fn(async () => [jar()]);
    const cb = setup([], { recognition: noName, readInventory: reader });
    await capture(PAIRS.jar);
    await screen.findByTestId('scan-no-name');
    expect(screen.getByText('No product name was read')).toBeTruthy();
    expect(reader).not.toHaveBeenCalled();
    expect(screen.getByTestId('name-chip-Parmigiano Reggiano')).toBeTruthy();
    press('scan-choose-list');
    expect(cb.onExit).toHaveBeenCalled();
    // a chip is a user action, and it runs the search
    await pressAsync('name-chip-Deluxe');
    await screen.findByTestId('scan-proposal');
    expect(reader).toHaveBeenCalledTimes(1);
  });
});

describe('inventory access', () => {
  it('the default reader only calls allIngredients; no write method runs through a whole scan', async () => {
    const stored = jar();
    svc.allIngredients.mockResolvedValue([stored]);
    const callbacks = {
      onDone: jest.fn(),
      onExit: jest.fn(),
      onAddIt: jest.fn(),
    };
    function Plain() {
      const selection = useCookSelection([stored], NOW);
      return (
        <CookScanScreen
          now={NOW}
          onSelect={selection.add}
          camera={GRANTED}
          recognition={recorded()}
          {...callbacks}
        />
      );
    }
    render(
      <ThemeProvider>
        <Plain />
      </ThemeProvider>,
    );
    await scan(PAIRS.jar);
    await pressAsync('proposal-yes');
    await screen.findByTestId('scan-result');
    expect(svc.allIngredients).toHaveBeenCalledTimes(1);
    // the afterEach hook checks that every write method was never called
  });

  it('an unreadable inventory is an explicit error with a retry and a way out', async () => {
    let fail = true;
    const reader = jest.fn(async () => {
      if (fail) {
        throw new Error('disk');
      }
      return [jar()];
    });
    setup([], { readInventory: reader });
    await scan(PAIRS.jar).catch(() => undefined);
    await screen.findByTestId('scan-read-error');
    expect(screen.getByText('Choose from my list')).toBeTruthy();
    fail = false;
    await pressAsync('scan-read-retry');
    await screen.findByTestId('scan-proposal');
  });
});

describe('development sample source', () => {
  const g = globalThis as unknown as { __DEV__: boolean };

  it('is absent when __DEV__ is false', async () => {
    const before = g.__DEV__;
    g.__DEV__ = false;
    try {
      render(
        <ThemeProvider>
          <CookScanScreen
            now={NOW}
            onSelect={jest.fn()}
            onDone={jest.fn()}
            onExit={jest.fn()}
            onAddIt={jest.fn()}
            camera={{ ensurePermission: async () => 'denied' }}
            readInventory={async () => []}
          />
        </ThemeProvider>,
      );
      await screen.findByTestId('scan-blocked');
      expect(screen.queryByTestId('dev-sample-box')).toBeNull();
      expect(screen.queryByText(/sample photo/i)).toBeNull();
      expect(screen.getByText('Choose from my list')).toBeTruthy();
    } finally {
      g.__DEV__ = before;
    }
  });

  it('is labelled honestly when __DEV__ is true', async () => {
    expect(g.__DEV__).toBe(true);
    render(
      <ThemeProvider>
        <CookScanScreen
          now={NOW}
          onSelect={jest.fn()}
          onDone={jest.fn()}
          onExit={jest.fn()}
          onAddIt={jest.fn()}
          camera={{ ensurePermission: async () => 'denied' }}
          readInventory={async () => []}
        />
      </ThemeProvider>,
    );
    await screen.findByTestId('scan-blocked');
    expect(screen.getByText(/not the camera/i)).toBeTruthy();
  });
});
