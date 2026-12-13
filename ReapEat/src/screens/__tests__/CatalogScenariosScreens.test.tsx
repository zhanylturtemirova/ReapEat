/**
 * Card (S07) and S08 for the four groups and for a product short only in total. Jest only, local
 * catalog adapter, axios and fetch throw. Not a device or simulator check.
 */
import React from 'react';
import { configure, fireEvent, render, screen, within } from '@testing-library/react-native';
configure({ asyncUtilTimeout: 5000 });
import axios from 'axios';
import RecipeResultsScreen from '../RecipeResultsScreen';
import { ThemeProvider } from '../../theme/ThemeContext';
import { LocalCatalogAdapter, LOCAL_CATALOG_FORMAT_VERSION } from '../../integrations/recipes/LocalCatalogAdapter';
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

const NOW = new Date(2026, 11, 9, 12);
const unknown = { type: 'unknown' as const };
const attribution = { catalogId: 'scn', catalogVersion: '1', sourceVersion: null, textAuthors: 'test', textLicense: 'test', textLicenseURL: null, changes: null, photo: null };
const mk = (id: string, ingredients: Recipe['ingredients']): Recipe => ({
  id, title: id, imageURL: null, cookingTimeMinutes: null, servings: null, steps: ['Cook.'],
  sourceURL: null, sourceName: 'Scenario test', isDemo: false, nutrition: null, ingredients, attribution,
});
const line = (name: string, quantity: number | null, unit: string, measureText: string) =>
  ({ name, quantity, unit, measureText, allergenStatus: unknown });
const adapterFor = (r: Recipe) => new LocalCatalogAdapter({ formatVersion: LOCAL_CATALOG_FORMAT_VERSION, catalogId: 'scn', catalogVersion: '1', entries: [{ recipe: r, admitted: true }] });
const lot = (name: string, quantity: number, unit: string): Ingredient => ({
  id: `l-${name}`, name, quantity, unit, expiryDate: null, manufactureDate: null, dateType: 'unknown', isSample: false,
});
const textOf = (node: { props: { children?: unknown } }): string => {
  const walk = (c: unknown): string => typeof c === 'string' ? c : Array.isArray(c) ? c.map(walk).join('') : c && typeof c === 'object' && 'props' in (c as object) ? walk((c as { props: { children?: unknown } }).props.children) : '';
  return walk(node.props.children);
};
function open(r: Recipe, inventory: Ingredient[], selected: Ingredient[], thresholdN: number) {
  render(
    <ThemeProvider>
      <RecipeResultsScreen selectedLots={selected} inventory={inventory} thresholdN={thresholdN} pantryEnabled={false}
        allergyFilter={[]} now={NOW} onClose={() => undefined} adapter={adapterFor(r)} />
    </ThemeProvider>,
  );
}

describe('four groups stay visible together', () => {
  const ID = 'scn:four';
  const r = mk(ID, [
    line('Eggs', 3, 'pcs', '3'),
    line('Cheese', 50, 'g', '50 g'),
    line('Butter', 10, 'g', '10 g'),
    line('Chives', null, '', 'to taste'),
  ]);
  const inv = [lot('Eggs', 3, 'pcs'), lot('Cheese', 50, 'g'), lot('Chives', 1, 'bunch')];
  it('card and S08: Uses selected, Also uses, Missing and Quantity not verified', async () => {
    open(r, inv, [inv[0]], 1);
    const card = await screen.findByTestId(`recipe-${ID}`);
    expect(textOf(within(card).getByTestId(`recipe-${ID}-group-usesSelected`))).toBe('Uses selected: Eggs');
    expect(textOf(within(card).getByTestId(`recipe-${ID}-group-alsoUses`))).toBe('Also uses from your fridge: Cheese');
    expect(textOf(within(card).getByTestId(`recipe-${ID}-group-missing`))).toBe('Missing: Butter (needs 10 g)');
    expect(textOf(within(card).getByTestId(`recipe-${ID}-unverified`))).toBe('Quantity not verified: Chives (to taste): no amount given');
    fireEvent.press(card);
    await screen.findByTestId('recipe-detail-screen');
    expect(textOf(screen.getByTestId('detail-group-usesSelected'))).toBe('Uses selected: Eggs');
    expect(textOf(screen.getByTestId('detail-group-alsoUses'))).toBe('Also uses from your fridge: Cheese');
    expect(textOf(screen.getByTestId('detail-group-missing'))).toBe('Missing: Butter (needs 10 g)');
    expect(textOf(screen.getByTestId('detail-line-3'))).toContain('Quantity not verified');
  });
});

describe('a product short only in total is explained once', () => {
  const ID = 'scn:total';
  const r = mk(ID, [line('Eggs', 3, 'pcs', '3 eggs'), line('Eggs', 1, 'pcs', '1 egg'), line('Flour', 100, 'g', '100 g')]);
  const inv = [lot('Eggs', 2, 'pcs'), lot('Flour', 500, 'g')];
  const TOTAL = 'need 4 pcs in total (3 pcs + 1 pcs), have 2 pcs, short by 2 pcs';
  it('card: one Missing entry for Eggs with the total; Flour is in Also uses', async () => {
    open(r, inv, [inv[0]], 1);
    const card = await screen.findByTestId(`recipe-${ID}`);
    expect(textOf(within(card).getByTestId(`recipe-${ID}-group-missing`))).toBe(`Missing: Eggs: ${TOTAL}`);
    expect(textOf(within(card).getByTestId(`recipe-${ID}-group-alsoUses`))).toBe('Also uses from your fridge: Flour');
    expect(within(card).queryByTestId(`recipe-${ID}-group-usesSelected`)).toBeNull();
    expect(card.props.accessibilityLabel).toMatch(/Missing: 1 ingredient/);
  });
  it('S08: the total once on the first egg line, the second line points to it', async () => {
    open(r, inv, [inv[0]], 1);
    fireEvent.press(await screen.findByTestId(`recipe-${ID}`));
    await screen.findByTestId('recipe-detail-screen');
    expect(textOf(screen.getByTestId('detail-group-missing'))).toBe(`Missing: Eggs: ${TOTAL}`);
    const l0 = textOf(screen.getByTestId('detail-line-0'));
    const l1 = textOf(screen.getByTestId('detail-line-1'));
    expect(l0).toContain(TOTAL);
    expect(l0).toContain('Missing');
    expect(l1).toContain('Part of a total shortage');
    expect(l1).toContain('see the total above');
    expect(l1).not.toContain('in total (');
    expect(textOf(screen.getByTestId('detail-line-2'))).toContain('Available');
  });
  it('S08: a line that fits alone is not shown as Missing', async () => {
    const inv3 = [lot('Eggs', 3, 'pcs'), lot('Flour', 500, 'g')];
    open(r, inv3, [inv3[0]], 1);
    fireEvent.press(await screen.findByTestId(`recipe-${ID}`));
    await screen.findByTestId('recipe-detail-screen');
    const l0 = textOf(screen.getByTestId('detail-line-0'));
    expect(l0).toContain('Part of a total shortage');
    expect(l0).toContain('need 4 pcs in total (3 pcs + 1 pcs), have 3 pcs, short by 1 pcs');
    expect(l0).not.toMatch(/Missing/);
  });
});
