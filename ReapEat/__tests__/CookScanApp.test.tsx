/**
 * Cook scan through the real App and the real CookScreen (tasks 40 and 41): the Scan button,
 * the permission, the selection that comes back, and "Add it".
 * Replaced: the camera module (mock Camera, permission statics as jest mocks), the text
 * recognizer (RECORDED REAL Apple Vision lines, Mac output), InventoryService (in-memory reads;
 * every write method is a mock that must stay uncalled during a scan) and axios.
 * This proves wiring. It does not prove the camera, the permission dialog, the simulator or a phone.
 * @format
 */
import React from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import App from '../App';
import { InventoryService } from '../src/storage/InventoryService';
import { UserPreferencesStore } from '../src/storage/UserPreferencesStore';
import { Ingredient } from '../src/types';
import { PAIRS } from '../src/testSupport/recordedRecognizer';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('axios', () => ({
  __esModule: true,
  default: { get: jest.fn(async () => ({ data: { meals: null } })) },
}));

let mockPhotoQueue: string[] = [];
const mockRequestPermission = jest.fn(async () => 'granted');
jest.mock('react-native-vision-camera', () => {
  const R = require('react');
  const { View } = require('react-native');
  const Camera = R.forwardRef((_props: unknown, ref: unknown) => {
    R.useImperativeHandle(ref, () => ({
      takePhoto: async () => ({ path: mockPhotoQueue.shift() }),
    }));
    return R.createElement(View, { testID: 'mock-camera' });
  });
  Camera.getCameraPermissionStatus = () => 'not-determined';
  Camera.requestCameraPermission = () => mockRequestPermission();
  return { Camera, useCameraDevice: () => ({ id: 'mock-back' }) };
});

jest.mock('../src/integrations/recognition', () => {
  const actual = jest.requireActual('../src/integrations/recognition');
  const { RecordedRecognizer: Recorded } = jest.requireActual(
    '../src/testSupport/recordedRecognizer',
  );
  return {
    ...actual,
    createRecognitionAdapter: () =>
      new actual.NativeTextRecognitionAdapter(new Recorded()),
  };
});

const mockStore: Ingredient[] = [];
jest.mock('../src/storage/InventoryService', () => ({
  InventoryService: {
    allIngredients: jest.fn(async () => [...mockStore]),
    add: jest.fn(),
    createNew: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    deduct: jest.fn(),
    clearSampleIngredients: jest.fn(),
  },
}));
const svc = InventoryService as unknown as Record<string, jest.Mock>;
const WRITES = [
  'add',
  'createNew',
  'update',
  'remove',
  'deduct',
  'clearSampleIngredients',
];

const jar: Ingredient = {
  id: 'jar',
  name: 'Deluxe Tomatensauce',
  quantity: 400,
  unit: 'g',
  expiryDate: new Date(2028, 9, 29, 12),
  dateType: 'bestbefore',
  manufactureDate: null,
  isSample: false,
};
const rice: Ingredient = {
  id: 'rice',
  name: 'Rice',
  quantity: 500,
  unit: 'g',
  expiryDate: new Date(2028, 0, 5, 12),
  dateType: 'bestbefore',
  manufactureDate: null,
  isSample: false,
};

async function openCook() {
  render(<App />);
  await screen.findByTestId('fridge-screen');
  await act(async () => {
    fireEvent.press(screen.getByTestId('tab-Cook'));
  });
  await screen.findByTestId('cook-screen');
  await screen.findByTestId('cook-scan-button');
}

const pressAsync = async (id: string) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(id));
  });
};

async function takeAndUse(id: string) {
  mockPhotoQueue.push(id);
  await pressAsync('take-photo');
  await screen.findByTestId('scan-preview');
  await pressAsync('use-photo');
}

async function scanJar() {
  await pressAsync('cook-scan-button');
  await screen.findByTestId('scan-step-label');
  await takeAndUse(PAIRS.jar.label);
  await screen.findByTestId('scan-step-date');
  await takeAndUse(PAIRS.jar.date);
}

beforeEach(async () => {
  mockPhotoQueue = [];
  mockStore.length = 0;
  jest.clearAllMocks();
  await UserPreferencesStore.clear();
});

afterEach(() => {
  for (const w of WRITES) {
    expect(svc[w]).not.toHaveBeenCalled();
  }
});

describe('Cook scan from the Cook tab', () => {
  it('the permission is requested only when the user taps "Scan a product"', async () => {
    mockStore.push(jar, rice);
    await openCook();
    expect(mockRequestPermission).not.toHaveBeenCalled();
    await pressAsync('cook-scan-button');
    await screen.findByTestId('scan-step-label');
    expect(mockRequestPermission).toHaveBeenCalledTimes(1);
  });

  it('a confirmed lot comes back selected, exactly once, and the inventory is only read', async () => {
    mockStore.push(jar, rice);
    await openCook();
    expect(screen.getByTestId('selected-count').props.children).toBe(
      'No product selected',
    );
    await scanJar();
    await screen.findByTestId('scan-proposal');
    await pressAsync('proposal-yes');
    await screen.findByTestId('scan-result');
    await pressAsync('scan-done');
    await waitFor(() =>
      expect(screen.getByTestId('selected-count').props.children).toBe(
        '1 selected',
      ),
    );
    expect(
      screen.getByTestId('cook-lot-jar').props.accessibilityState.checked,
    ).toBe(true);
    expect(
      screen.getByTestId('cook-lot-rice').props.accessibilityState.checked,
    ).toBe(false);
  });

  it('no match: "Add it" opens the existing Add review and selects nothing', async () => {
    mockStore.push(rice);
    await openCook();
    await scanJar();
    await screen.findByTestId('scan-none');
    await pressAsync('scan-add-it');
    await screen.findByTestId('product-draft-screen');
    // the review is the existing Add flow: nothing is saved or selected until the user saves
    expect(screen.getByTestId('selected-count').props.children).toBe(
      'No product selected',
    );
  });
});
