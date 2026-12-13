/**
 * DATA-07: the local TEST BATCH (25 Wikibooks recipes, not publicly admitted) through the real App in a
 * Debug build: Fridge -> "Cook with this" -> Cook (local test batch source) -> results at N = 0 / 1 / 2 ->
 * recipe -> save -> restart -> open from Saved. Network is forbidden: axios and fetch THROW, and every test
 * asserts at the end that neither was called (so TheMealDB is never reached, and there is no fallback when
 * the local source finds nothing). The inventory is read-only here (a mock that records writes); saved
 * recipes use the REAL SavedRecipesService over the fake table. Proves wiring and rules in Jest, not SQLite
 * or a device.
 */
import React from 'react';
import { act, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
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
const eggs = (n: number) => lot('l-eggs', 'Eggs', n, 'pcs', { expiryDate: dayAt(1), dateType: 'useby' });

// Real recipe of the batch: "Omelette of Breadcrumbs" (4 eggs, 25 g breadcrumbs, garlic and parsley
// without a usable amount, salt and olive oil as pantry staples).
const OMELETTE = 'wikibooks-test:360917';
const garlic = lot('l-garlic', 'Garlic', 1, 'pcs');
const parsley = lot('l-parsley', 'Parsley', 1, 'pcs');
const crumbs = (grams: number) => lot('l-crumbs', 'Breadcrumbs', grams, 'g');

const textOf = (id: string): string => {
  const walk = (n: unknown): string =>
    typeof n === 'string' ? n : n && typeof n === 'object' ? ((n as { children?: unknown[] }).children ?? []).map(walk).join('') : '';
  return walk(screen.getByTestId(id));
};

beforeEach(async () => {
  g.__DEV__ = true;
  (axios.get as jest.Mock).mockClear();
  fetchMock.mockClear();
  (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;
  require('../src/testSupport/fakeSavedRecipesDb').sharedFakeSavedDb.reset();
  mockStore.length = 0;
  await AsyncStorage.clear();
  await UserPreferencesStore.clear();
});
afterEach(() => {
  g.__DEV__ = devBefore;
  expect(axios.get as jest.Mock).not.toHaveBeenCalled(); // TheMealDB is never reached
  expect(fetchMock).not.toHaveBeenCalled();
});

/** Fridge -> "Cook with this" on the eggs -> local test batch source -> Find recipes. */
async function searchFromFridge(stock: Ingredient[], n: number, lotId = 'l-eggs') {
  mockStore.push(...stock);
  await UserPreferencesStore.update({ thresholdN: n });
  render(<App />);
  await screen.findByTestId('fridge-screen');
  await act(async () => { fireEvent.press(await screen.findByTestId(`cook-with-${lotId}`)); });
  await screen.findByTestId('cook-with-note');
  await act(async () => { fireEvent(await screen.findByTestId('dev-recipe-source-batch-switch'), 'valueChange', true); });
  await waitFor(() => expect(textOf('dev-recipe-source-note')).toMatch(/local test batch/));
  await act(async () => { fireEvent.press(screen.getByTestId('find-recipes')); });
  await screen.findByTestId('recipe-results-screen');
  await waitFor(() => expect(screen.queryByTestId('results-loading')).toBeNull());
}
const card = () => screen.queryByTestId(`recipe-${OMELETTE}`);

describe('the explicit local mode', () => {
  it('is stored under its own key and leaves the user preferences alone', async () => {
    await UserPreferencesStore.update({ thresholdN: 3 });
    const before = await AsyncStorage.getItem('@reapeat/user_preferences');
    mockStore.push(eggs(4));
    render(<App />);
    await screen.findByTestId('fridge-screen');
    await act(async () => { fireEvent.press(screen.getByTestId('tab-Cook')); });
    await act(async () => { fireEvent(await screen.findByTestId('dev-recipe-source-batch-switch'), 'valueChange', true); });
    await waitFor(async () => expect(await AsyncStorage.getItem(DEV_RECIPE_SOURCE_KEY)).toBe('batch'));
    expect(await AsyncStorage.getItem('@reapeat/user_preferences')).toBe(before);
  });

  it('the batch is not offered when __DEV__ is false (a normal build keeps TheMealDB)', async () => {
    g.__DEV__ = false;
    mockStore.push(eggs(4));
    render(<App />);
    await screen.findByTestId('fridge-screen');
    await act(async () => { fireEvent.press(screen.getByTestId('tab-Cook')); });
    await screen.findByTestId('cook-screen');
    expect(screen.queryByTestId('dev-recipe-source-batch-switch')).toBeNull();
  });
});

describe('limits on a real recipe of the batch', () => {
  it('N=0, everything at home: the recipe is in, nothing to buy, amounts that cannot be checked are named', async () => {
    await searchFromFridge([eggs(4), crumbs(25), garlic, parsley], 0);
    expect(card()).toBeTruthy();
    expect(screen.queryByTestId(`recipe-${OMELETTE}-group-toBuy`)).toBeNull(); // enough at home: not a purchase
    expect(textOf(`recipe-${OMELETTE}-group-usesSelected`)).toBe('Uses selected: egg');
    expect(textOf(`recipe-${OMELETTE}-group-alsoUses`)).toBe('Also uses from your fridge: breadcrumb');
    const check = textOf(`recipe-${OMELETTE}-group-check`);
    expect(check).toMatch(/garlic \(1 clove of garlic, minced\): quantity needs checking/);
    expect(check).toMatch(/parsley \(Parsley, finely chopped\): quantity needs checking/);
  });

  it('breadcrumbs missing: out at N=0, in at N=1 with exactly 25 g to buy', async () => {
    await searchFromFridge([eggs(4), garlic, parsley], 0);
    expect(card()).toBeNull();
    screen.unmount();
    mockStore.length = 0;
    await AsyncStorage.removeItem('@reapeat/user_preferences');
    await searchFromFridge([eggs(4), garlic, parsley], 1);
    expect(textOf(`recipe-${OMELETTE}-group-toBuy`)).toBe('To buy: breadcrumb: 25 g');
    expect(textOf(`recipe-${OMELETTE}-group-usesSelected`)).toBe('Uses selected: egg');
  });

  it('3 eggs and 10 g breadcrumbs: out at N=1, in at N=2 with 1 egg and 15 g to buy', async () => {
    await searchFromFridge([eggs(3), crumbs(10), garlic, parsley], 1);
    expect(card()).toBeNull();
    screen.unmount();
    mockStore.length = 0;
    await searchFromFridge([eggs(3), crumbs(10), garlic, parsley], 2);
    expect(textOf(`recipe-${OMELETTE}-group-toBuy`)).toBe('To buy: egg: 1 pcs (have 3 pcs, need 4 pcs); breadcrumb: 15 g (have 10 g, need 25 g)');
    expect(screen.queryByTestId(`recipe-${OMELETTE}-group-alsoUses`)).toBeNull();
  });

  it('every shown recipe uses the eggs', async () => {
    await searchFromFridge([eggs(4), garlic], 2);
    const ids = screen.queryAllByTestId(/^recipe-wikibooks-test:\d+$/).map(c => String(c.props.testID));
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      // The eggs are either enough (Uses selected) or an amount that cannot be checked (Check quantity).
      const uses = screen.queryByTestId(`${id}-group-usesSelected`);
      const check = screen.queryByTestId(`${id}-group-check`);
      const named = (uses ? textOf(`${id}-group-usesSelected`) : '') + (check ? textOf(`${id}-group-check`) : '');
      expect(named).toMatch(/\begg/i);
    }
  });

  it('a product with no recipe in the batch gives the empty state: no network, no switch to TheMealDB', async () => {
    const caviar = lot('l-caviar', 'Caviar', 1, 'pcs', { expiryDate: dayAt(1), dateType: 'useby' });
    await searchFromFridge([caviar], 2, 'l-caviar');
    await screen.findByTestId('results-empty');
    expect(textOf('results-must-use')).toMatch(/Only recipes that use Caviar/);
    expect(screen.queryByTestId('results-network-error')).toBeNull();
    expect(screen.queryByTestId('results-provider-error')).toBeNull();
    expect(screen.getByTestId('results-back-to-selection')).toBeTruthy();
    expect(axios.get as jest.Mock).not.toHaveBeenCalled();
  });
});

describe('open, save, restart, Saved', () => {
  it('the recipe opens with the shopping list, saves, and shows its source and licence after a restart', async () => {
    await searchFromFridge([eggs(4), garlic, parsley], 1);
    await act(async () => { fireEvent.press(screen.getByTestId(`recipe-${OMELETTE}`)); });
    await screen.findByTestId('recipe-detail-screen');
    expect(textOf('detail-group-toBuy')).toBe('To buy: breadcrumb: 25 g');
    expect(screen.getByTestId('detail-image-blank')).toBeTruthy(); // no photo
    expect(textOf('detail-source')).toMatch(/Source: Wikibooks Cookbook/);
    await act(async () => { fireEvent.press(screen.getByTestId('detail-save')); });
    await waitFor(() => expect(within(screen.getByTestId('detail-save')).getByText('✓ Saved')).toBeTruthy());

    screen.unmount();
    // Restart: a new App over the same stored data; the network still throws.
    render(<App />);
    await screen.findByTestId('fridge-screen');
    await act(async () => { fireEvent.press(screen.getByTestId('tab-Saved')); });
    fireEvent.press(await screen.findByTestId(`saved-open-${OMELETTE}`));
    await screen.findByTestId('recipe-detail-screen');
    expect(textOf('detail-source')).toMatch(/Source: Wikibooks Cookbook/);
    expect(textOf('detail-credit-0')).toMatch(/^Text: Wikibooks contributors \(https:\/\/en\.wikibooks\.org\/wiki\/Cookbook:Omelette_of_Breadcrumbs\?action=history\)\. Licence: CC BY-SA 4\.0/);
    expect(textOf('detail-credit-1')).toBe('Version: wikibooks-test 3.3.1-test2, source version 4517804.');
    expect(textOf('detail-credit-2')).toMatch(/no step text changed/);
    expect(textOf('detail-credit-3')).toBe('No photo for this recipe.');
    expect(screen.getByTestId('detail-source-link')).toBeTruthy();
    // opening a saved recipe wrote nothing to the fridge
    const inv = require('../src/storage/InventoryService').InventoryService;
    for (const w of ['add', 'createNew', 'update', 'remove', 'deduct', 'clearSampleIngredients']) {
      expect(inv[w]).not.toHaveBeenCalled();
    }
  }, 30000);
});

// ─── DATA-08: the two added recipes ─────────────────────────────────────────────────────────────────────

const FARIKAL = 'wikibooks-test:469521'; // Fårikål (Norwegian Lamb and Cabbage Stew): white cabbage, mutton, peppercorns
const CHIPS = 'wikibooks-test:447607'; // Potato Chips: potatoes, oil, salt, no amounts
const nearUseBy = { expiryDate: dayAt(1), dateType: 'useby' as const };

describe('DATA-08: a cabbage through Fridge -> Cook with this -> local batch', () => {
  it('2 kg white cabbage at home, no mutton: out at N=0, in at N=1 with exactly the mutton to buy', async () => {
    const stock = [lot('l-cab', 'White cabbage', 2, 'kg', nearUseBy), lot('l-pep', 'Whole black peppercorns', 30, 'g')];
    await searchFromFridge(stock, 0, 'l-cab');
    expect(screen.queryByTestId(`recipe-${FARIKAL}`)).toBeNull();
    screen.unmount();
    mockStore.length = 0;
    await searchFromFridge(stock, 1, 'l-cab');
    expect(textOf(`recipe-${FARIKAL}-group-usesSelected`)).toBe('Uses selected: white cabbage');
    expect(textOf(`recipe-${FARIKAL}-group-toBuy`)).toBe('To buy: mutton shoulder: 2000 g');
    // teaspoons of peppercorns against grams at home cannot be compared: named, not called enough, not bought
    expect(textOf(`recipe-${FARIKAL}-group-check`)).toBe(
      'Check quantity: whole black peppercorn (5 teaspoons whole black peppercorns): quantity needs checking (recipe in tsp, your stock in g; no equivalent given)',
    );
    expect(screen.queryByTestId(`recipe-${FARIKAL}-group-alsoUses`)).toBeNull();

    await act(async () => { fireEvent.press(screen.getByTestId(`recipe-${FARIKAL}`)); });
    await screen.findByTestId('recipe-detail-screen');
    expect(textOf('detail-group-toBuy')).toBe('To buy: mutton shoulder: 2000 g');
    expect(textOf('detail-source')).toMatch(/Source: Wikibooks Cookbook/);
    expect(screen.getByTestId('detail-image-blank')).toBeTruthy();
  });

  it('1 piece of white cabbage (the basket of DATA-07): the 2 kg line cannot be compared, and the recipe needs N=2', async () => {
    const stock = [lot('l-cab', 'White cabbage', 1, 'pcs', nearUseBy), lot('l-on', 'Onion', 2, 'pcs'), lot('l-car', 'Carrots', 500, 'g')];
    await searchFromFridge(stock, 1, 'l-cab');
    await screen.findByTestId('results-empty'); // nothing fits at N=1: mutton and peppercorns are both missing
    expect(textOf('results-must-use')).toMatch(/Only recipes that use White cabbage/);
    screen.unmount();
    mockStore.length = 0;
    await searchFromFridge(stock, 2, 'l-cab');
    expect(textOf(`recipe-${FARIKAL}-group-toBuy`)).toBe('To buy: mutton shoulder: 2000 g; whole black peppercorn: 5 tsp');
    expect(textOf(`recipe-${FARIKAL}-group-check`)).toBe(
      'Check quantity: white cabbage (2 kg white cabbage): quantity needs checking (recipe in kg, your stock in pcs; no equivalent given)',
    );
    expect(screen.queryByTestId(`recipe-${FARIKAL}-group-usesSelected`)).toBeNull(); // not called enough
  });

  it('the cabbage recipe saves and opens again after a restart with its source, revision and licence', async () => {
    const stock = [lot('l-cab', 'White cabbage', 2, 'kg', nearUseBy), lot('l-pep', 'Whole black peppercorns', 30, 'g')];
    await searchFromFridge(stock, 1, 'l-cab');
    await act(async () => { fireEvent.press(screen.getByTestId(`recipe-${FARIKAL}`)); });
    await screen.findByTestId('recipe-detail-screen');
    await act(async () => { fireEvent.press(screen.getByTestId('detail-save')); });
    await waitFor(() => expect(within(screen.getByTestId('detail-save')).getByText('✓ Saved')).toBeTruthy());
    screen.unmount();
    render(<App />);
    await screen.findByTestId('fridge-screen');
    await act(async () => { fireEvent.press(screen.getByTestId('tab-Saved')); });
    fireEvent.press(await screen.findByTestId(`saved-open-${FARIKAL}`));
    await screen.findByTestId('recipe-detail-screen');
    expect(textOf('detail-credit-0')).toMatch(/Licence: CC BY-SA 4\.0/);
    expect(textOf('detail-credit-1')).toBe('Version: wikibooks-test 3.3.1-test2, source version 4630337.');
    expect(textOf('detail-credit-3')).toBe('No photo for this recipe.');
  }, 30000);
});

describe('DATA-08: potatoes through Cook with this', () => {
  it('Potato Chips fits at N=0 and does not invent an amount for the potatoes', async () => {
    const stock = [lot('l-pot', 'Potatoes', 2, 'kg', nearUseBy)];
    await searchFromFridge(stock, 0, 'l-pot');
    expect(screen.getByTestId(`recipe-${CHIPS}`)).toBeTruthy();
    expect(screen.queryByTestId(`recipe-${CHIPS}-group-toBuy`)).toBeNull();
    expect(textOf(`recipe-${CHIPS}-group-check`)).toBe('Check quantity: potato (Potatoes): quantity needs checking (no amount given)');
    expect(screen.queryByTestId(`recipe-${CHIPS}-group-usesSelected`)).toBeNull(); // enough is not claimed
  });
});
