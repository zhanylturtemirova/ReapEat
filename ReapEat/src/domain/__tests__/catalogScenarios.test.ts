/**
 * Domain scenarios on the synthetic test catalog (src/testSupport/localTestCatalog.ts) and small
 * inline recipes: N boundaries, optional, "to taste", alternatives, comparable shortage, the
 * multi-line total, unit not comparable, and the bare-number rule. Jest only.
 */
import { match } from '../recipeMatching';
import {
  matchGroups,
  missingItemTexts,
  optionalItemTexts,
  quantityNotVerifiedTexts,
} from '../recipeResultText';
import { detailLineViews } from '../recipeDetailText';
import { mapMealToRecipe } from '../../integrations/recipes/TheMealDBAdapter';
import { createTestCatalog, PASTA_ID, RICE_ID, TOAST_ID } from '../../testSupport/localTestCatalog';
import { Ingredient, Recipe, RecipeIngredient } from '../../types';

const NOW = new Date(2026, 11, 9, 12);
const u = { type: 'unknown' as const };
const lot = (name: string, quantity: number, unit: string): Ingredient => ({
  id: `lot-${name}-${unit}`, name, quantity, unit, expiryDate: null, manufactureDate: null, dateType: 'unknown', isSample: false,
});
const opts = (thresholdN: number, selectedNames: string[] = []) => ({ thresholdN, pantryEnabled: false, allergyFilter: [], selectedNames });
const fromCatalog = (id: string): Recipe => {
  const e = createTestCatalog().entries.find(x => x.recipe.id === id);
  if (!e) throw new Error(`no ${id}`);
  return e.recipe;
};
const ing = (name: string, quantity: number | null, unit: string, measureText: string, optional?: boolean): RecipeIngredient =>
  ({ name, quantity, unit, measureText, allergenStatus: u, ...(optional ? { optional: true } : {}) });
const recipe = (ingredients: RecipeIngredient[]): Recipe => ({
  id: 'scn:1', title: 'Scenario', imageURL: null, cookingTimeMinutes: null, servings: null, steps: ['Cook.'],
  ingredients, sourceURL: null, sourceName: 'scenario test', isDemo: false, nutrition: null,
});

describe('N boundaries on the test toast (eggs, bread, butter)', () => {
  const toast = fromCatalog(TOAST_ID);
  const eggsAndBread = [lot('Eggs', 2, 'pcs'), lot('Bread', 2, 'slice')];
  it('N=0: butter missing, the toast is out; N=1: it is in with missingCount 1', () => {
    expect(match([toast], eggsAndBread, opts(0), NOW)).toEqual([]);
    const [r] = match([toast], eggsAndBread, opts(1), NOW);
    expect(r.missingCount).toBe(1);
    expect(missingItemTexts(r)).toEqual(['Butter (needs 10 g)']);
  });
  it('two missing positions: out at N=1, in at N=2', () => {
    const inv = [lot('Eggs', 2, 'pcs')];
    expect(match([toast], inv, opts(1), NOW)).toEqual([]);
    expect(match([toast], inv, opts(2), NOW)[0].missingCount).toBe(2);
  });
  it('everything in stock: in at N=0 with missingCount 0', () => {
    const [r] = match([toast], [...eggsAndBread, lot('Butter', 250, 'g')], opts(0), NOW);
    expect(r.missingCount).toBe(0);
  });
  it('a shortage of eggs counts once: 2 needed, 1 in stock, N=1 passes with one missing position', () => {
    const [r] = match([toast], [lot('Eggs', 1, 'pcs'), lot('Bread', 2, 'slice'), lot('Butter', 50, 'g')], opts(1), NOW);
    expect(r.missingCount).toBe(1);
    expect(missingItemTexts(r)).toEqual(['Eggs: need 2 pcs, have 1 pcs, short by 1 pcs']);
  });
});

describe('shortage in comparable units (test pasta, 200 g)', () => {
  it('150 g in stock against 200 g: short by 50 g, counted once', () => {
    const inv = [lot('Pasta', 150, 'g'), lot('Tomatoes', 3, 'pcs'), lot('Olive oil', 1, 'tbsp')];
    expect(match([fromCatalog(PASTA_ID)], inv, opts(0), NOW)).toEqual([]);
    const [r] = match([fromCatalog(PASTA_ID)], inv, opts(1), NOW);
    expect(r.missingCount).toBe(1);
    expect(missingItemTexts(r)).toEqual(['Pasta: need 200 g, have 150 g, short by 50 g']);
  });
  it('0.2 kg in stock against 200 g is enough (same family)', () => {
    const inv = [lot('Pasta', 0.2, 'kg'), lot('Tomatoes', 3, 'pcs'), lot('Olive oil', 1, 'tbsp')];
    expect(match([fromCatalog(PASTA_ID)], inv, opts(0), NOW)).toHaveLength(1);
  });
});

describe('"to taste" is required with an unknown quantity (test rice)', () => {
  const inv = [lot('Rice', 500, 'g'), lot('Egg', 2, 'pcs')];
  it('soy sauce absent: missing and counted; N=0 excludes, N=1 includes', () => {
    expect(match([fromCatalog(RICE_ID)], inv, opts(0), NOW)).toEqual([]);
    const [r] = match([fromCatalog(RICE_ID)], inv, opts(1), NOW);
    expect(r.missingCount).toBe(1);
    expect(r.lines[2].optional).toBe(false);
    expect(missingItemTexts(r)).toEqual(['Soy sauce (to taste)']);
  });
  it('soy sauce in the fridge: quantity not verified with reason noQuantity, not counted, never optional', () => {
    const [r] = match([fromCatalog(RICE_ID)], [...inv, lot('Soy sauce', 1, 'ml')], opts(0), NOW);
    expect(r.missingCount).toBe(0);
    expect(r.lines[2].state).toBe('quantityNotVerified');
    expect(r.lines[2].unverifiedReason).toBe('noQuantity');
    expect(r.lines[2].optional).toBe(false);
    expect(quantityNotVerifiedTexts(r)).toEqual(['Soy sauce (to taste): no amount given']);
    expect(optionalItemTexts(r)).toEqual([]);
  });
});

describe('optional is outside N and shown in "Optional (not counted)"', () => {
  const r0 = recipe([ing('egg', 2, 'pcs', '2 eggs'), ing('rum', null, '', 'A few drops rum (optional)', true)]);
  it('passes at N=0, rum listed apart, not in Missing', () => {
    const [r] = match([r0], [lot('Eggs', 2, 'pcs')], opts(0, ['Eggs']), NOW);
    expect(r.missingCount).toBe(0);
    const groups = matchGroups(r, 'search');
    expect(groups.map(g => g.key)).toEqual(['usesSelected', 'optional']);
    expect(groups[1].label).toBe('Optional (not counted)');
    expect(groups[1].items).toEqual(['rum (A few drops rum (optional)): not in your fridge']);
  });
});

describe('"A or B" alternatives: the current model cannot represent them', () => {
  // RecipeIngredient has one name per line and no alternatives field. A line "Butter or margarine"
  // is one position with that exact name; margarine in the fridge does not cover it, and the
  // alternative is never offered. Decision: recipes with an "A or B" ingredient must be kept OUT of
  // the pilot catalog until alternatives are modelled. This test documents the limit.
  const r0 = recipe([ing('egg', 2, 'pcs', '2 eggs'), ing('butter or margarine', 10, 'g', '10 g butter or margarine')]);
  it('margarine in stock does not satisfy the line: it counts as missing', () => {
    const inv = [lot('Eggs', 2, 'pcs'), lot('Margarine', 100, 'g')];
    expect(match([r0], inv, opts(0), NOW)).toEqual([]);
    const [r] = match([r0], inv, opts(1), NOW);
    expect(r.missingCount).toBe(1);
    expect(r.lines[1].state).toBe('missing');
  });
  it('the model has no alternatives field', () => {
    expect(Object.keys(r0.ingredients[1]).sort()).toEqual(['allergenStatus', 'measureText', 'name', 'quantity', 'unit']);
  });
});

describe('several lines of one product that add up', () => {
  const eggs = (a: number, b: number) =>
    recipe([ing('Eggs', a, 'pcs', `${a} eggs`), ing('Eggs', b, 'pcs', `${b} egg`), ing('Flour', 100, 'g', '100 g')]);
  const flour = lot('Flour', 500, 'g');
  it('3 + 1 eggs against 2: one position, one count, one total sentence', () => {
    const [r] = match([eggs(3, 1)], [lot('Eggs', 2, 'pcs'), flour], opts(1, ['Eggs']), NOW);
    expect(r.missingCount).toBe(1);
    expect(r.shortfalls).toEqual([{ ingredientName: 'Eggs', needed: 4, available: 2, unit: 'pcs', parts: [3, 1] }]);
    expect(missingItemTexts(r)).toEqual(['Eggs: need 4 pcs in total (3 pcs + 1 pcs), have 2 pcs, short by 2 pcs']);
    expect(match([eggs(3, 1)], [lot('Eggs', 2, 'pcs'), flour], opts(0, ['Eggs']), NOW)).toEqual([]);
  });
  it('a line that fits alone is not short on its own', () => {
    const [r] = match([eggs(3, 1)], [lot('Eggs', 3, 'pcs'), flour], opts(1, ['Eggs']), NOW);
    expect(r.lines[0].state).toBe('short');
    expect(r.lines[0].shortAlone).toBe(false);
    expect(r.lines[1].shortAlone).toBe(false);
    const views = detailLineViews(r);
    expect(views.map(v => v.stateWord)).toEqual(['Part of a total shortage', 'Part of a total shortage', '✓ Available']);
    // Said once: the first line has the total, the second points to it.
    expect(views[0].extra).toBe('need 4 pcs in total (3 pcs + 1 pcs), have 3 pcs, short by 1 pcs');
    expect(views[1].extra).toBe('see the total above');
  });
  it('a line that is too big alone keeps the word Missing', () => {
    const [r] = match([eggs(3, 1)], [lot('Eggs', 2, 'pcs'), flour], opts(1, ['Eggs']), NOW);
    expect(r.lines[0].shortAlone).toBe(true);
    expect(r.lines[1].shortAlone).toBe(false);
    expect(detailLineViews(r).map(v => v.stateWord).slice(0, 2)).toEqual(['Missing', 'Part of a total shortage']);
  });
  it('enough in total: both lines are available, nothing is short', () => {
    const [r] = match([eggs(3, 1)], [lot('Eggs', 4, 'pcs'), flour], opts(0, ['Eggs']), NOW);
    expect(r.lines.map(l => l.state)).toEqual(['ok', 'ok', 'ok']);
    expect(r.shortfalls).toEqual([]);
  });
});

describe('unit not comparable', () => {
  const r0 = recipe([ing('Flour', 1, 'cup', '1 cup')]);
  it('"1 cup" against 100 g, no stated equivalent: unitNotComparable, not counted toward N', () => {
    const [r] = match([r0], [lot('Flour', 100, 'g')], opts(0), NOW);
    expect(r.missingCount).toBe(0);
    expect(r.lines[0].state).toBe('quantityNotVerified');
    expect(r.lines[0].unverifiedReason).toBe('unitNotComparable');
    expect(quantityNotVerifiedTexts(r)).toEqual(['Flour (1 cup): recipe in cup, your stock in g; no equivalent given']);
  });
});

describe('bare number rule', () => {
  const meal = (name: string, measure: string) =>
    mapMealToRecipe({ idMeal: '1', strMeal: 'T', strIngredient1: name, strMeasure1: measure } as never).ingredients[0];
  it('a bare "2" for egg is 2 pcs; for flour it is no quantity', () => {
    expect(meal('Eggs', '2')).toMatchObject({ quantity: 2, unit: 'pcs', measureText: '2' });
    expect(meal('Flour', '2')).toMatchObject({ quantity: null, unit: '', measureText: '2' });
    expect(meal('Flour', '3 Large')).toMatchObject({ quantity: null, measureText: '3 Large' });
    expect(meal('Eggs', '3 Large')).toMatchObject({ quantity: 3, unit: 'pcs' });
    expect(meal('Garlic', '2')).toMatchObject({ quantity: null });
  });
  it('matching: a stored bare number (quantity 2, no unit) is pcs for egg and noQuantity for flour', () => {
    const r0 = recipe([ing('Egg', 2, '', '2'), ing('Flour', 2, '', '2')]);
    const [r] = match([r0], [lot('Eggs', 1, 'pcs'), lot('Flour', 500, 'g')], opts(1), NOW);
    expect(r.lines[0].state).toBe('short');
    expect(r.lines[1].state).toBe('quantityNotVerified');
    expect(r.lines[1].unverifiedReason).toBe('noQuantity');
    expect(r.missingCount).toBe(1);
    expect(r.lines[1].ingredient.measureText).toBe('2');
  });
});
