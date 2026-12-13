/**
 * DATA-08, the risk noted in DATA-07: right after launch the stored Debug recipe source is read ASYNCHRONOUSLY. A tap
 * on "Find recipes" before that read finishes must not search TheMealDB when a local source was chosen earlier.
 * The read is held back here by a gate on AsyncStorage.getItem for the source key, so the "early tap" is exact and
 * not a matter of timing luck. axios and fetch THROW and every test asserts they were never called.
 * Proves wiring in Jest (not a device).
 * @format
 */
import React from 'react';
import { act, configure, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import App from '../App';
import { UserPreferencesStore } from '../src/storage/UserPreferencesStore';
import { Ingredient } from '../src/types';
import { DEV_RECIPE_SOURCE_KEY } from '../src/dev/devRecipeSource';

configure({ asyncUtilTimeout: 5000 });

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('axios', () => ({
  __esModule: true,
  default: { get: jest.fn(() => { throw new Error('network must not be used'); }) },
}));
jest.mock('../src/storage/db', () => require('../src/testSupport/fakeSavedRecipesDb').dbMockModule);
const mockStore: Ingredient[] = [];
jest.mock('../src/storage/InventoryService', () => ({
  InventoryService: {
    allIngredients: jest.fn(async () => [...mockStore]),
    add: jest.fn(), createNew: jest.fn(), update: jest.fn(), remove: jest.fn(), deduct: jest.fn(),
    clearSampleIngredients: jest.fn(),
  },
}));
const fetchMock = jest.fn(() => { throw new Error('network must not be used'); });
const g = globalThis as unknown as { __DEV__: boolean };
const devBefore = g.__DEV__;

const dayAt = (offset: number) => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset, 12);
};
const lot = (id: string, name: string, quantity: number, unit: string, over: Partial<Ingredient> = {}): Ingredient => ({
  id, name, quantity, unit, expiryDate: null, manufactureDate: null, dateType: 'unknown', isSample: false, ...over,
});
const eggs = lot('l-eggs', 'Eggs', 4, 'pcs', { expiryDate: dayAt(1), dateType: 'useby' });
const OMELETTE = 'wikibooks-test:360917'; // Omelette of Breadcrumbs, in the batch

const textOf = (id: string): string => {
  const walk = (n: unknown): string =>
    typeof n === 'string' ? n : n && typeof n === 'object' ? ((n as { children?: unknown[] }).children ?? []).map(walk).join('') : '';
  return walk(screen.getByTestId(id));
};

/**
 * Holds back the ANSWER of the read of the stored source until `release()`. The value is taken when the read is
 * called (like a real slow read), so a write made meanwhile does not change it. Other keys are read normally.
 */
function gateSourceRead() {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const real = AsyncStorage.getItem.bind(AsyncStorage);
  const spy = jest.spyOn(AsyncStorage, 'getItem').mockImplementation(async (k: string) => {
    const value = await real(k);
    if (k === DEV_RECIPE_SOURCE_KEY) {
      await gate;
    }
    return value;
  });
  return { release, spy };
}

beforeEach(async () => {
  g.__DEV__ = true;
  (axios.get as jest.Mock).mockClear();
  fetchMock.mockClear();
  (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;
  require('../src/testSupport/fakeSavedRecipesDb').sharedFakeSavedDb.reset();
  mockStore.length = 0;
  mockStore.push(eggs, lot('l-garlic', 'Garlic', 1, 'pcs'), lot('l-parsley', 'Parsley', 1, 'pcs'));
  await AsyncStorage.clear();
  await UserPreferencesStore.clear();
  await UserPreferencesStore.update({ thresholdN: 1 });
});
afterEach(() => {
  jest.restoreAllMocks();
  g.__DEV__ = devBefore;
  expect(axios.get as jest.Mock).not.toHaveBeenCalled(); // TheMealDB is never reached
  expect(fetchMock).not.toHaveBeenCalled();
});

describe('early "Find recipes" while the stored source is still being read', () => {
  it('a tap before the read finishes waits for it and then searches the local batch, never TheMealDB', async () => {
    await AsyncStorage.setItem(DEV_RECIPE_SOURCE_KEY, 'batch'); // chosen in an earlier session
    const { release } = gateSourceRead();
    render(<App />);
    await screen.findByTestId('fridge-screen');
    await act(async () => { fireEvent.press(await screen.findByTestId('cook-with-l-eggs')); });
    await screen.findByTestId('cook-with-note');
    // The stored source has NOT been read yet: the switch still shows the default.
    expect(textOf('dev-recipe-source-note')).toMatch(/TheMealDB \(normal\)/);

    await act(async () => { fireEvent.press(screen.getByTestId('find-recipes')); });

    // No search has run: no results screen yet and no request.
    expect(axios.get as jest.Mock).not.toHaveBeenCalled();
    expect(screen.queryByTestId('recipe-results-screen')).toBeNull();

    await act(async () => { release(); });
    await screen.findByTestId('recipe-results-screen');
    await waitFor(() => expect(screen.queryByTestId('results-loading')).toBeNull());
    expect(screen.queryByTestId('results-network-error')).toBeNull();
    expect(textOf(`recipe-${OMELETTE}-group-toBuy`)).toBe('To buy: breadcrumb: 25 g');
    expect(axios.get as jest.Mock).not.toHaveBeenCalled();
  });

  it('the same for a plain selection (no "Cook with this")', async () => {
    await AsyncStorage.setItem(DEV_RECIPE_SOURCE_KEY, 'batch');
    const { release } = gateSourceRead();
    render(<App />);
    await screen.findByTestId('fridge-screen');
    await act(async () => { fireEvent.press(screen.getByTestId('tab-Cook')); });
    await act(async () => { fireEvent.press(await screen.findByTestId('cook-lot-l-eggs')); });
    await act(async () => { fireEvent.press(screen.getByTestId('find-recipes')); });
    expect(axios.get as jest.Mock).not.toHaveBeenCalled();
    expect(screen.queryByTestId('recipe-results-screen')).toBeNull();
    await act(async () => { release(); });
    await screen.findByTestId('recipe-results-screen');
    await waitFor(() => expect(screen.queryByTestId('results-loading')).toBeNull());
    expect(screen.queryByTestId('results-network-error')).toBeNull();
    expect(screen.getByTestId(`recipe-${OMELETTE}`)).toBeTruthy();
  });

  it('the older local pilot source is waited for in the same way', async () => {
    await AsyncStorage.setItem(DEV_RECIPE_SOURCE_KEY, 'local');
    const { release } = gateSourceRead();
    render(<App />);
    await screen.findByTestId('fridge-screen');
    await act(async () => { fireEvent.press(screen.getByTestId('tab-Cook')); });
    await act(async () => { fireEvent.press(await screen.findByTestId('cook-lot-l-eggs')); });
    await act(async () => { fireEvent.press(screen.getByTestId('find-recipes')); });
    expect(axios.get as jest.Mock).not.toHaveBeenCalled();
    await act(async () => { release(); });
    await screen.findByTestId('recipe-results-screen');
    await waitFor(() => expect(screen.queryByTestId('results-loading')).toBeNull());
    expect(screen.queryByTestId('results-network-error')).toBeNull();
  });

  it('after the read finished, the stored source is used at once (no wait)', async () => {
    await AsyncStorage.setItem(DEV_RECIPE_SOURCE_KEY, 'batch');
    render(<App />);
    await screen.findByTestId('fridge-screen');
    await act(async () => { fireEvent.press(screen.getByTestId('tab-Cook')); });
    await waitFor(() => expect(textOf('dev-recipe-source-note')).toMatch(/local test batch/));
    await act(async () => { fireEvent.press(await screen.findByTestId('cook-lot-l-eggs')); });
    await act(async () => { fireEvent.press(screen.getByTestId('find-recipes')); });
    await screen.findByTestId('recipe-results-screen');
    await waitFor(() => expect(screen.queryByTestId('results-loading')).toBeNull());
    expect(screen.getByTestId(`recipe-${OMELETTE}`)).toBeTruthy();
  });
});

describe('a late read must not undo what the user chose meanwhile', () => {
  it('the user turns the test batch on while the stored value (the pilot) is still being read', async () => {
    await AsyncStorage.setItem(DEV_RECIPE_SOURCE_KEY, 'local');
    const { release } = gateSourceRead();
    render(<App />);
    await screen.findByTestId('fridge-screen');
    await act(async () => { fireEvent.press(screen.getByTestId('tab-Cook')); });
    await act(async () => { fireEvent(await screen.findByTestId('dev-recipe-source-batch-switch'), 'valueChange', true); });
    expect(textOf('dev-recipe-source-note')).toMatch(/local test batch/);
    await act(async () => { release(); });
    await act(async () => { await Promise.resolve(); });
    expect(textOf('dev-recipe-source-note')).toMatch(/local test batch/); // not flipped back to the pilot
    await waitFor(async () => expect(await AsyncStorage.getItem(DEV_RECIPE_SOURCE_KEY)).toBe('batch'));
  });
});
