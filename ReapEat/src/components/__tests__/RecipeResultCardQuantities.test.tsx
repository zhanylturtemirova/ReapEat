/** The S07 card explains short and unverified lines. Jest only, not a device check. */
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import RecipeResultCard from '../RecipeResultCard';
import { ThemeProvider } from '../../theme/ThemeContext';
import { match } from '../../domain/recipeMatching';
import { Ingredient, Recipe, RecipeIngredient } from '../../types';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

const NOW = new Date(2026, 11, 7, 12);
const lot = (name: string, quantity: number, unit: string): Ingredient => ({
  id: name, name, quantity, unit, expiryDate: null, manufactureDate: null, dateType: 'unknown', isSample: false,
});
const ing = (name: string, quantity: number | null, unit: string, measureText: string, extra: Partial<RecipeIngredient> = {}): RecipeIngredient => ({
  name, quantity, unit, measureText, allergenStatus: { type: 'unknown' }, ...extra,
});
const recipe = (ingredients: RecipeIngredient[]): Recipe => ({
  id: 'r', title: 'Card test', imageURL: null, cookingTimeMinutes: null, servings: null, steps: [],
  ingredients, sourceURL: null, sourceName: 'test', isDemo: false, nutrition: null,
});
const textOf = (node: { props: { children?: unknown } }): string => {
  const walk = (c: unknown): string => typeof c === 'string' ? c : Array.isArray(c) ? c.map(walk).join('') : c && typeof c === 'object' && 'props' in (c as object) ? walk((c as { props: { children?: unknown } }).props.children) : '';
  return walk(node.props.children);
};
function card(r: Recipe, inv: Ingredient[]) {
  const [result] = match([r], inv, { thresholdN: 3, pantryEnabled: false, allergyFilter: [] }, NOW);
  render(<ThemeProvider><RecipeResultCard result={result} testID="c" /></ThemeProvider>);
}

it('shows the shortfall for 2 eggs against 1', () => {
  card(recipe([ing('Eggs', 2, 'pcs', '2')]), [lot('Egg', 1, 'pcs')]);
  expect(textOf(screen.getByTestId('c-group-missing'))).toBe('Missing: Eggs: need 2 pcs, have 1 pcs, short by 1 pcs');
});

it('shows the shortfall for 500 g flour against 200 g', () => {
  card(recipe([ing('Flour', 500, 'g', '500 g')]), [lot('Flour', 200, 'g')]);
  expect(textOf(screen.getByTestId('c-group-missing'))).toBe('Missing: Flour: need 500 g, have 200 g, short by 300 g');
});

it('explains cups against grams', () => {
  card(recipe([ing('Flour', 2, 'cup', '2 cups')]), [lot('Flour', 500, 'g')]);
  expect(textOf(screen.getByTestId('c-unverified'))).toBe(
    'Quantity not verified: Flour (2 cups): recipe in cup, your stock in g; no equivalent given',
  );
  expect(screen.queryByTestId('c-group-missing')).toBeNull();
});

it('says "no amount given" for a line without an amount', () => {
  card(recipe([ing('Chives', null, '', 'to taste')]), [lot('Chives', 1, 'bunch')]);
  expect(textOf(screen.getByTestId('c-unverified'))).toBe('Quantity not verified: Chives (to taste): no amount given');
});

it('names the source equivalent used for a shortfall', () => {
  card(recipe([ing('Milk', 1, 'cup', '1 cup (240 ml)', { equivalents: [{ quantity: 240, unit: 'ml' }] })]), [lot('Milk', 100, 'ml')]);
  expect(textOf(screen.getByTestId('c-group-missing'))).toBe(
    'Missing: Milk: need 240 ml, have 100 ml, short by 140 ml (compared using source equivalent 240 ml)',
  );
});
