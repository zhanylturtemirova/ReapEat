/**
 * DATA-05 Debug pilot through the real App: the developer switch on Cook, the five original
 * pilot recipes, N=0 and N=1, the card without photo, Save, a fresh App (restart) and reopening
 * from Saved with source and credits. axios and fetch THROW, so any network call fails the test.
 * Saved recipes run through the REAL SavedRecipesService over the fake table (db module mock).
 * Proves wiring in Jest only; the simulator run is recorded in the DATA-05 report.
 */
import React from 'react';
import { act, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
configure({ asyncUtilTimeout: 5000 });
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import App from '../App';
import { UserPreferencesStore } from '../src/storage/UserPreferencesStore';
import { Ingredient } from '../src/types';
import { NO_PHOTO_CREDIT_TEXT } from '../src/domain/recipeDetailText';
import { validateLocalCatalog } from '../src/integrations/recipes/LocalCatalogAdapter';
import { PILOT_RECIPES, PILOT_SOURCE_NAME, createPilotCatalog } from '../src/dev/localPilotCatalog';
import { DEV_RECIPE_SOURCE_KEY, adapterFor } from '../src/dev/devRecipeSource';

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
const lot = (id: string, name: string, quantity: number, unit: string): Ingredient => ({
  id, name, quantity, unit, expiryDate: null, manufactureDate: null, dateType: 'unknown', isSample: false,
});
const OMELETTE = 'devpilot:cheese-omelette';
const FRIED_RICE = 'devpilot:egg-fried-rice';

beforeEach(async () => {
  g.__DEV__ = true;
  (axios.get as jest.Mock).mockClear();
  fetchMock.mockClear();
  (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;
  require('../src/testSupport/fakeSavedRecipesDb').sharedFakeSavedDb.reset();
  mockStore.length = 0;
  // Eggs 3 and cheese 50 g, no butter: omelette misses 1; fried rice misses rice, peas, soy (3).
  mockStore.push(lot('l-eggs', 'Eggs', 3, 'pcs'), lot('l-cheese', 'Cheese', 50, 'g'));
  await AsyncStorage.clear();
  await UserPreferencesStore.clear();
});
afterEach(() => {
  g.__DEV__ = devBefore;
  expect(axios.get as jest.Mock).not.toHaveBeenCalled();
  expect(fetchMock).not.toHaveBeenCalled();
});

describe('pilot catalog', () => {
  it('has five admitted original recipes with no photos and full credits', () => {
    const entries = validateLocalCatalog(createPilotCatalog());
    expect(entries).toHaveLength(5);
    expect(entries.every(e => e.admitted)).toBe(true);
    for (const r of PILOT_RECIPES) {
      expect(r.imageURL).toBeNull();
      expect(r.attribution?.photo).toBeNull();
      expect(r.sourceName).toBe(PILOT_SOURCE_NAME);
      expect(r.id.startsWith('devpilot:')).toBe(true);
      expect(JSON.stringify(r)).not.toMatch(/wikibooks|themealdb|wikimedia|http/i);
    }
  });
  it('the normal source is the default; only "local" gives the local adapter', async () => {
    expect(adapterFor('themealdb')).toBeUndefined();
    const a = adapterFor('local')!;
    expect((await a.searchByIngredient('eggs')).map(s => s.id)).toEqual([OMELETTE, FRIED_RICE]);
  });
});

async function openCook() {
  render(<App />);
  await screen.findByTestId('fridge-screen');
  await act(async () => { fireEvent.press(screen.getByTestId('tab-Cook')); });
  await screen.findByTestId('cook-screen');
}
async function search(n: number) {
  await UserPreferencesStore.update({ thresholdN: n, pantryEnabled: false });
  await openCook();
  await act(async () => { fireEvent(await screen.findByTestId('dev-recipe-source-switch'), 'valueChange', true); });
  await waitFor(() => expect(screen.getByTestId('dev-recipe-source-note').props.children).toMatch(/local pilot catalog/));
  fireEvent.press(await screen.findByTestId('cook-lot-l-eggs'));
  await act(async () => { fireEvent.press(screen.getByTestId('find-recipes')); });
  await screen.findByTestId('recipe-results-screen');
}

describe('Debug switch through the App', () => {
  it('is absent when __DEV__ is false', async () => {
    g.__DEV__ = false;
    await openCook();
    expect(screen.queryByTestId('dev-recipe-source')).toBeNull();
  });
  it('stores the choice under its own key and leaves user preferences alone', async () => {
    await UserPreferencesStore.update({ thresholdN: 4 });
    const before = await AsyncStorage.getItem('@reapeat/user_preferences');
    await openCook();
    await act(async () => { fireEvent(await screen.findByTestId('dev-recipe-source-switch'), 'valueChange', true); });
    await waitFor(async () => expect(await AsyncStorage.getItem(DEV_RECIPE_SOURCE_KEY)).toBe('local'));
    expect(await AsyncStorage.getItem('@reapeat/user_preferences')).toBe(before);
  });
  it('N=0: no recipe passes (omelette misses butter)', async () => {
    await search(0);
    expect(await screen.findByTestId('results-empty')).toBeTruthy();
  });
  it('N=1: the omelette appears with its source, opens without photo, saves, and reopens after a restart', async () => {
    await search(1);
    await screen.findByTestId('results-list');
    expect(screen.getByTestId(`recipe-${OMELETTE}`)).toBeTruthy();
    expect(screen.queryByTestId(`recipe-${FRIED_RICE}`)).toBeNull();
    expect(within(screen.getByTestId(`recipe-${OMELETTE}`)).getByText(`Source: ${PILOT_SOURCE_NAME}`)).toBeTruthy();
    fireEvent.press(screen.getByTestId(`recipe-${OMELETTE}`));
    await screen.findByTestId('recipe-detail-screen');
    expect(screen.getByTestId('detail-image-blank')).toBeTruthy();
    expect(within(screen.getByTestId('detail-credits')).getByText(NO_PHOTO_CREDIT_TEXT)).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByTestId('detail-save')); });
    await waitFor(() => expect(within(screen.getByTestId('detail-save')).getByText('✓ Saved')).toBeTruthy());
    screen.unmount();
    // Restart: a new App over the same stored data, network still throwing.
    render(<App />);
    await screen.findByTestId('fridge-screen');
    await act(async () => { fireEvent.press(screen.getByTestId('tab-Saved')); });
    fireEvent.press(await screen.findByTestId(`saved-open-${OMELETTE}`));
    await screen.findByTestId('recipe-detail-screen');
    expect(screen.getByTestId('detail-source').props.children).toEqual(['Source: ', PILOT_SOURCE_NAME]);
    expect(screen.getByTestId('detail-image-blank')).toBeTruthy();
    expect(within(screen.getByTestId('detail-credits')).getByText('Text: ReapEat project (original test recipes). Licence: Original test text for the Debug pilot, not for release.')).toBeTruthy();
  }, 20000);
});
