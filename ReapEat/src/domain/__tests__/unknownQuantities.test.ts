/**
 * "Enough", "short" and "quantity cannot be checked" (steering: Unknown quantities and units).
 * Pure domain tests: match() with in-memory lots. Jest only.
 */
import { Ingredient, Recipe, RecipeIngredient } from '../../types';
import { match, MatchOptions } from '../recipeMatching';
import {
  equivalentNote,
  missingItemTexts,
  quantityNotVerifiedTexts,
  unverifiedReasonText,
} from '../recipeResultText';
import { detailLineViews } from '../recipeDetailText';
import { parseStoredRecipe, serializeRecipe } from '../savedRecipe';

const NOW = new Date(2026, 11, 7, 12);
const OPTS: MatchOptions = { thresholdN: 0, pantryEnabled: false, allergyFilter: [] };

const lot = (name: string, quantity: number, unit: string): Ingredient => ({
  id: `lot-${name}-${unit}`, name, quantity, unit, expiryDate: null, manufactureDate: null,
  dateType: 'unknown', isSample: false,
});
const ing = (
  name: string, quantity: number | null, unit: string, measureText: string,
  extra: Partial<RecipeIngredient> = {},
): RecipeIngredient => ({
  name, quantity, unit, measureText, allergenStatus: { type: 'unknown' }, ...extra,
});
const recipe = (ingredients: RecipeIngredient[]): Recipe => ({
  id: 'r', title: 'T', imageURL: null, cookingTimeMinutes: null, servings: null, steps: [],
  ingredients, sourceURL: null, sourceName: 'test', isDemo: false, nutrition: null,
});
const run = (r: Recipe, inv: Ingredient[], n = 0) => match([r], inv, { ...OPTS, thresholdN: n }, NOW);

describe('a. eggs: short by 1 pcs, counts once', () => {
  const r = recipe([ing('Eggs', 2, 'pcs', '2')]);
  const inv = [lot('Egg', 1, 'pcs')];
  it('fails at N=0 and passes at N=1 with missingCount 1', () => {
    expect(run(r, inv, 0)).toHaveLength(0);
    const out = run(r, inv, 1);
    expect(out).toHaveLength(1);
    expect(out[0].missingCount).toBe(1);
    expect(out[0].lines[0].state).toBe('short');
    expect(missingItemTexts(out[0])).toEqual(['Eggs: need 2 pcs, have 1 pcs, short by 1 pcs']);
  });
});

describe('b. flour in the same unit', () => {
  it('recipe 500 g, stock 200 g: short by 300 g', () => {
    const out = run(recipe([ing('Flour', 500, 'g', '500 g')]), [lot('Flour', 200, 'g')], 1);
    expect(out[0].missingCount).toBe(1);
    expect(missingItemTexts(out[0])).toEqual(['Flour: need 500 g, have 200 g, short by 300 g']);
  });
});

describe('c. cups against grams, no equivalent', () => {
  const r = recipe([ing('Flour', 2, 'cup', '2 cups')]);
  const out = run(r, [lot('Flour', 500, 'g')], 0);
  it('is quantity not verified with reason unitNotComparable and not counted', () => {
    expect(out).toHaveLength(1);
    expect(out[0].missingCount).toBe(0);
    expect(out[0].lines[0].state).toBe('quantityNotVerified');
    expect(out[0].lines[0].unverifiedReason).toBe('unitNotComparable');
    expect(out[0].lines[0].stockUnits).toEqual(['g']);
    expect(out[0].lines[0].usedEquivalent).toBeUndefined();
  });
  it('explains why', () => {
    expect(unverifiedReasonText(out[0].lines[0])).toBe(
      'recipe in cup, your stock in g; no equivalent given',
    );
    expect(quantityNotVerifiedTexts(out[0])).toEqual([
      'Flour (2 cups): recipe in cup, your stock in g; no equivalent given',
    ]);
    expect(detailLineViews(out[0])[0].extra).toBe('recipe in cup, your stock in g; no equivalent given');
  });
  it('a line without an amount gets reason noQuantity ("to taste" stays required, never optional)', () => {
    const o = run(recipe([ing('Chives', null, '', 'to taste')]), [lot('Chives', 1, 'bunch')], 0);
    expect(o[0].lines[0].unverifiedReason).toBe('noQuantity');
    expect(o[0].lines[0].optional).toBe(false);
    expect(unverifiedReasonText(o[0].lines[0])).toBe('no amount given');
    // absent from the stock: still missing and counted
    expect(run(recipe([ing('Chives', null, '', 'to taste')]), [], 0)).toHaveLength(0);
  });
  it('a stated equivalent of another kind than the stock is named in the reason', () => {
    const o = run(
      recipe([ing('Flour', 1, 'cup', '1 cup (240 ml)', { equivalents: [{ quantity: 240, unit: 'ml' }] })]),
      [lot('Flour', 500, 'g')],
    );
    expect(o[0].lines[0].state).toBe('quantityNotVerified');
    expect(unverifiedReasonText(o[0].lines[0])).toBe(
      'recipe in cup, your stock in g; stated equivalent 240 ml does not match your stock',
    );
  });
});

describe('d. source equivalent', () => {
  const r = recipe([ing('Milk', 1, 'cup', '1 cup (240 ml)', { equivalents: [{ quantity: 240, unit: 'ml' }] })]);
  it('stock 500 ml: enough, with usedEquivalent', () => {
    const o = run(r, [lot('Milk', 500, 'ml')]);
    expect(o[0].missingCount).toBe(0);
    expect(o[0].lines[0].state).toBe('ok');
    expect(o[0].lines[0].usedEquivalent).toBe(true);
    expect(equivalentNote(o[0].lines[0])).toBe('compared using source equivalent 240 ml');
    expect(detailLineViews(o[0])[0].extra).toBe('compared using source equivalent 240 ml');
  });
  it('stock 100 ml: short by 140 ml', () => {
    const o = run(r, [lot('Milk', 100, 'ml')], 1);
    expect(o[0].missingCount).toBe(1);
    expect(o[0].lines[0].state).toBe('short');
    expect(missingItemTexts(o[0])).toEqual([
      'Milk: need 240 ml, have 100 ml, short by 140 ml (compared using source equivalent 240 ml)',
    ]);
  });
  it('the main unit wins when the stock has its kind', () => {
    const o = run(r, [lot('Milk', 2, 'cup')]);
    expect(o[0].lines[0].usedEquivalent).toBeUndefined();
    expect(o[0].lines[0].state).toBe('ok');
  });
});

describe('e. oz is never converted', () => {
  it('oz against g stays unverified, and against l too', () => {
    for (const stock of [lot('Cheese', 500, 'g'), lot('Cheese', 1, 'l')]) {
      const o = run(recipe([ing('Cheese', 8, 'oz', '8 oz')]), [stock]);
      expect(o[0].lines[0].state).toBe('quantityNotVerified');
      expect(o[0].lines[0].unverifiedReason).toBe('unitNotComparable');
      expect(o[0].missingCount).toBe(0);
    }
  });
  it('lb compares with g and kg (mass by definition)', () => {
    const o = run(recipe([ing('Beef', 1, 'lb', '1 lb')]), [lot('Beef', 400, 'g')], 1);
    expect(o[0].lines[0].state).toBe('short');
    expect(run(recipe([ing('Beef', 1, 'lb', '1 lb')]), [lot('Beef', 0.5, 'kg')])).toHaveLength(1);
  });
});

describe('g. spoons compare only with the same unit word', () => {
  it('tbsp against tbsp compares', () => {
    const r = recipe([ing('Honey', 3, 'tbsp', '3 tbsp')]);
    expect(run(r, [lot('Honey', 4, 'tbsp')])[0].lines[0].state).toBe('ok');
    const s = run(r, [lot('Honey', 1, 'tbsp')], 1);
    expect(s[0].lines[0].state).toBe('short');
    expect(missingItemTexts(s[0])).toEqual(['Honey: need 3 tbsp, have 1 tbsp, short by 2 tbsp']);
  });
  it('tbsp against ml, cup against ml and tsp against tbsp stay unverified', () => {
    const cases: [string, string, string][] = [['tbsp', 'ml', 'a'], ['cup', 'ml', 'b'], ['tsp', 'tbsp', 'c']];
    for (const [ru, su] of cases) {
      const o = run(recipe([ing('Honey', 1, ru, `1 ${ru}`)]), [lot('Honey', 500, su)]);
      expect(o[0].lines[0].state).toBe('quantityNotVerified');
      expect(o[0].missingCount).toBe(0);
    }
  });
});

describe('f. saved round trip', () => {
  const withEq = recipe([
    ing('Milk', 1, 'cup', '1 cup (240 ml)', { equivalents: [{ quantity: 240, unit: 'ml' }] }),
  ]);
  it('keeps equivalents and the original line text', () => {
    const back = parseStoredRecipe(serializeRecipe(withEq));
    expect(back.ingredients[0].equivalents).toEqual([{ quantity: 240, unit: 'ml' }]);
    expect(back.ingredients[0].measureText).toBe('1 cup (240 ml)');
  });
  it.each([
    ['not an array', 'x'],
    ['entry without unit', [{ quantity: 240 }]],
    ['empty unit', [{ quantity: 240, unit: '' }]],
    ['zero quantity', [{ quantity: 0, unit: 'ml' }]],
    ['negative quantity', [{ quantity: -1, unit: 'ml' }]],
    ['string quantity', [{ quantity: '240', unit: 'ml' }]],
    ['null entry', [null]],
  ])('rejects invalid equivalents: %s', (_n, bad) => {
    const json = JSON.parse(serializeRecipe(withEq));
    json.ingredients[0].equivalents = bad;
    expect(() => parseStoredRecipe(JSON.stringify(json))).toThrow();
  });
});
