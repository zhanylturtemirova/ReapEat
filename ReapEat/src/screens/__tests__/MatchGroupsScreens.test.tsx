/**
 * The groups on both surfaces: the S07 card and S08 opened from the search (RecipeResultsScreen
 * with a local adapter and the real match()), and S08 opened from Saved (no selection shown).
 * axios and fetch throw. Jest only; not a device or simulator check.
 */
import React from 'react';
import { configure, fireEvent, render, screen, within } from '@testing-library/react-native';
configure({ asyncUtilTimeout: 5000 });
import axios from 'axios';
import RecipeResultsScreen from '../RecipeResultsScreen';
import SavedRecipesScreen from '../SavedRecipesScreen';
import { ThemeProvider } from '../../theme/ThemeContext';
import { LocalCatalogAdapter, LOCAL_CATALOG_FORMAT_VERSION } from '../../integrations/recipes/LocalCatalogAdapter';
import { createSavedRecipesService } from '../../storage/SavedRecipesService';
import { createFakeSavedRecipesDb } from '../../testSupport/fakeSavedRecipesDb';
import { Ingredient, Recipe } from '../../types';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('axios', () => ({ __esModule: true, default: { get: jest.fn(() => { throw new Error('network must not be used'); }) } }));
jest.mock('../../storage/InventoryService', () => ({
  InventoryService: { allIngredients: jest.fn(() => { throw new Error('InventoryService must not be used'); }) },
}));
const fetchMock = jest.fn(() => { throw new Error('network must not be used'); });
beforeEach(() => { (globalThis as unknown as { fetch: unknown }).fetch = fetchMock; });
afterEach(() => {
  expect(axios.get as jest.Mock).not.toHaveBeenCalled();
  expect(fetchMock).not.toHaveBeenCalled();
});

const NOW = new Date(2026, 11, 6, 12);
const unknown = { type: 'unknown' as const };
const ID = 'grp:omelette';
const omelette: Recipe = {
  id: ID, title: 'Group Omelette', imageURL: null, cookingTimeMinutes: null, servings: null, steps: ['Cook.'],
  sourceURL: null, sourceName: 'Group test', isDemo: false, nutrition: null,
  ingredients: [
    { name: 'Eggs', quantity: 3, unit: 'pcs', measureText: '3', allergenStatus: unknown },
    { name: 'Cheese', quantity: 50, unit: 'g', measureText: '50 g', allergenStatus: unknown },
    { name: 'Butter', quantity: 10, unit: 'g', measureText: '10 g', allergenStatus: unknown },
  ],
  attribution: { catalogId: 'grp', catalogVersion: '1', sourceVersion: null, textAuthors: 'test', textLicense: 'test', textLicenseURL: null, changes: null, photo: null },
};
const adapter = new LocalCatalogAdapter({ formatVersion: LOCAL_CATALOG_FORMAT_VERSION, catalogId: 'grp', catalogVersion: '1', entries: [{ recipe: omelette, admitted: true }] });
const lot = (id: string, name: string, quantity: number, unit: string): Ingredient => ({
  id, name, quantity, unit, expiryDate: null, manufactureDate: null, dateType: 'unknown', isSample: false,
});
const EGGS = lot('l-eggs', 'Eggs', 3, 'pcs');
const textOf = (node: { props: { children?: unknown } }): string => {
  const walk = (c: unknown): string => typeof c === 'string' ? c : Array.isArray(c) ? c.map(walk).join('') : c && typeof c === 'object' && 'props' in (c as object) ? walk((c as { props: { children?: unknown } }).props.children) : '';
  return walk(node.props.children);
};

function results(cheese: number, thresholdN: number) {
  render(
    <ThemeProvider>
      <RecipeResultsScreen selectedLots={[EGGS]} inventory={[EGGS, lot('l-cheese', 'Cheese', cheese, 'g')]} thresholdN={thresholdN}
        pantryEnabled={false} allergyFilter={[]} now={NOW} onClose={() => undefined} adapter={adapter} />
    </ThemeProvider>,
  );
}

it('S07 N=1: card shows Uses selected / Also uses from your fridge / Missing', async () => {
  results(50, 1);
  const card = await screen.findByTestId(`recipe-${ID}`);
  expect(textOf(within(card).getByTestId(`recipe-${ID}-group-usesSelected`))).toBe('Uses selected: Eggs');
  expect(textOf(within(card).getByTestId(`recipe-${ID}-group-alsoUses`))).toBe('Also uses from your fridge: Cheese');
  expect(textOf(within(card).getByTestId(`recipe-${ID}-group-missing`))).toBe('Missing: Butter (needs 10 g)');
});

it('S08 opened from the search shows the same groups', async () => {
  results(50, 1);
  fireEvent.press(await screen.findByTestId(`recipe-${ID}`));
  await screen.findByTestId('recipe-detail-screen');
  expect(textOf(screen.getByTestId('detail-group-usesSelected'))).toBe('Uses selected: Eggs');
  expect(textOf(screen.getByTestId('detail-group-alsoUses'))).toBe('Also uses from your fridge: Cheese');
  expect(textOf(screen.getByTestId('detail-group-missing'))).toBe('Missing: Butter (needs 10 g)');
});

it('S07 N=0: the omelette does not pass', async () => {
  results(50, 0);
  expect(await screen.findByTestId('results-empty')).toBeTruthy();
  expect(screen.queryByTestId(`recipe-${ID}`)).toBeNull();
});

it('S07 20 g cheese: fails at N=1; at N=2 two missing positions with the shortfall', async () => {
  results(20, 1);
  expect(await screen.findByTestId('results-empty')).toBeTruthy();
  screen.unmount();
  results(20, 2);
  const card = await screen.findByTestId(`recipe-${ID}`);
  expect(textOf(within(card).getByTestId(`recipe-${ID}-group-missing`))).toBe('Missing: Cheese: need 50 g, have 20 g, short by 30 g; Butter (needs 10 g)');
  expect(within(card).queryByTestId(`recipe-${ID}-group-alsoUses`)).toBeNull();
  expect(card.props.accessibilityLabel).toMatch(/Missing: 2 ingredients/);
});

it('S08 opened from Saved claims no selection', async () => {
  const fake = createFakeSavedRecipesDb();
  const service = createSavedRecipesService(async () => fake.db);
  await service.save(omelette);
  render(
    <ThemeProvider>
      <SavedRecipesScreen service={service} readInventory={async () => [EGGS, lot('l-cheese', 'Cheese', 50, 'g')]}
        readPreferences={async () => ({ pantryEnabled: false, allergyFilter: [] })} clock={() => NOW} />
    </ThemeProvider>,
  );
  fireEvent.press(await screen.findByTestId(`saved-open-${ID}`));
  await screen.findByTestId('recipe-detail-screen');
  expect(screen.queryByTestId('detail-group-usesSelected')).toBeNull();
  expect(screen.queryByTestId('detail-group-alsoUses')).toBeNull();
  expect(textOf(screen.getByTestId('detail-group-inFridge'))).toBe('In your fridge: Eggs, Cheese');
  expect(textOf(screen.getByTestId('detail-group-missing'))).toBe('Missing: Butter (needs 10 g)');
});

describe('pantry and unknown quantity are still explained', () => {
  const NOTE_ID = 'grp:notes';
  const notes: Recipe = {
    ...omelette, id: NOTE_ID, title: 'Notes Omelette',
    ingredients: [
      ...omelette.ingredients.slice(0, 2),
      { name: 'Salt', quantity: null, unit: '', measureText: 'a pinch', allergenStatus: unknown },
      { name: 'Chives', quantity: null, unit: '', measureText: 'to taste', allergenStatus: unknown },
    ],
  };
  const notesAdapter = new LocalCatalogAdapter({ formatVersion: LOCAL_CATALOG_FORMAT_VERSION, catalogId: 'grp', catalogVersion: '1', entries: [{ recipe: notes, admitted: true }] });
  const inv = [EGGS, lot('l-cheese', 'Cheese', 50, 'g'), lot('l-chives', 'Chives', 1, 'bunch')];
  function check(where: 'card' | 'detail') {
    if (where === 'card') {
      const card = screen.getByTestId(`recipe-${NOTE_ID}`);
      expect(textOf(within(card).getByTestId(`recipe-${NOTE_ID}-unverified`))).toBe('Quantity not verified: Chives (to taste): no amount given');
      expect(within(card).getByText('Not counted (pantry staples): Salt')).toBeTruthy();
      expect(textOf(within(card).getByTestId(`recipe-${NOTE_ID}-group-alsoUses`))).toBe('Also uses from your fridge: Cheese');
      expect(within(card).queryByTestId(`recipe-${NOTE_ID}-group-missing`)).toBeNull();
    } else {
      const lineText = (i: number) => textOf(screen.getByTestId(`detail-line-${i}`));
      expect(lineText(2)).toContain('Pantry staple assumed');
      expect(lineText(3)).toContain('Quantity not verified');
      const grouped = screen.getAllByTestId(/^detail-group-/).map(textOf).join(' ');
      expect(grouped).not.toMatch(/Salt|Chives/);
    }
  }
  it('S07 card and S08 from the search', async () => {
    render(
      <ThemeProvider>
        <RecipeResultsScreen selectedLots={[EGGS]} inventory={inv} thresholdN={0} pantryEnabled allergyFilter={[]} now={NOW} onClose={() => undefined} adapter={notesAdapter} />
      </ThemeProvider>,
    );
    await screen.findByTestId(`recipe-${NOTE_ID}`);
    check('card');
    fireEvent.press(screen.getByTestId(`recipe-${NOTE_ID}`));
    await screen.findByTestId('recipe-detail-screen');
    check('detail');
    expect(textOf(screen.getByTestId('detail-group-usesSelected'))).toBe('Uses selected: Eggs');
  });
  it('S08 from Saved (saved copy)', async () => {
    const fake = createFakeSavedRecipesDb();
    const service = createSavedRecipesService(async () => fake.db);
    await service.save(notes);
    render(
      <ThemeProvider>
        <SavedRecipesScreen service={service} readInventory={async () => inv} readPreferences={async () => ({ pantryEnabled: true, allergyFilter: [] })} clock={() => NOW} />
      </ThemeProvider>,
    );
    fireEvent.press(await screen.findByTestId(`saved-open-${NOTE_ID}`));
    await screen.findByTestId('recipe-detail-screen');
    check('detail');
    expect(textOf(screen.getByTestId('detail-group-inFridge'))).toBe('In your fridge: Eggs, Cheese');
    expect(screen.queryByTestId('detail-group-usesSelected')).toBeNull();
  });
});

describe('explicitly optional ingredients on both surfaces', () => {
  const OPT_ID = 'grp:palatschinken';
  const pal: Recipe = {
    ...omelette, id: OPT_ID, title: 'Palatschinken',
    ingredients: [
      { name: 'Eggs', quantity: 3, unit: 'pcs', measureText: '3 eggs', allergenStatus: unknown },
      { name: 'Milk', quantity: 250, unit: 'ml', measureText: '250 ml milk', allergenStatus: unknown },
      { name: 'Rum', quantity: null, unit: '', measureText: 'A few drops rum (optional)', allergenStatus: unknown, optional: true },
    ],
  };
  const palAdapter = new LocalCatalogAdapter({ formatVersion: LOCAL_CATALOG_FORMAT_VERSION, catalogId: 'grp', catalogVersion: '1', entries: [{ recipe: pal, admitted: true }] });
  const inv = [EGGS, lot('l-milk', 'Milk', 1, 'l')];
  it('N=0 passes; the card and S08 show the optional rum apart from Missing; saved copy reads back the same', async () => {
    render(
      <ThemeProvider>
        <RecipeResultsScreen selectedLots={[EGGS]} inventory={inv} thresholdN={0} pantryEnabled={false} allergyFilter={[]} now={NOW} onClose={() => undefined} adapter={palAdapter} />
      </ThemeProvider>,
    );
    const card = await screen.findByTestId(`recipe-${OPT_ID}`);
    expect(textOf(within(card).getByTestId(`recipe-${OPT_ID}-group-optional`))).toBe('Optional (not counted): Rum (A few drops rum (optional)): not in your fridge');
    expect(within(card).queryByTestId(`recipe-${OPT_ID}-group-missing`)).toBeNull();
    expect(card.props.accessibilityLabel).toMatch(/Missing: nothing/);
    fireEvent.press(card);
    await screen.findByTestId('recipe-detail-screen');
    expect(textOf(screen.getByTestId('detail-group-optional'))).toBe('Optional (not counted): Rum (A few drops rum (optional)): not in your fridge');
    expect(textOf(screen.getByTestId('detail-line-2'))).toContain('Optional · not in your fridge');
    screen.unmount();
    // Saved copy, read back by a fresh service, opened from Saved: same field, same result.
    const fake = createFakeSavedRecipesDb();
    await createSavedRecipesService(async () => fake.db).save(await palAdapter.getRecipeDetail(OPT_ID));
    const service = createSavedRecipesService(async () => fake.db);
    const list = await service.list();
    expect(list.recipes[0].recipe.ingredients[2].optional).toBe(true);
    render(
      <ThemeProvider>
        <SavedRecipesScreen service={service} readInventory={async () => inv} readPreferences={async () => ({ pantryEnabled: false, allergyFilter: [] })} clock={() => NOW} />
      </ThemeProvider>,
    );
    fireEvent.press(await screen.findByTestId(`saved-open-${OPT_ID}`));
    await screen.findByTestId('recipe-detail-screen');
    expect(textOf(screen.getByTestId('detail-why'))).toMatch(/Missing: nothing/);
    expect(textOf(screen.getByTestId('detail-group-optional'))).toBe('Optional (not counted): Rum (A few drops rum (optional)): not in your fridge');
  });
});
