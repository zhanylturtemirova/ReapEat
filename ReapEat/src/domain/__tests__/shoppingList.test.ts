/**
 * Pure shopping list built from match() results, and the "Cook with this" rules. No React, no
 * storage, no Debug modules.
 */
import { match } from '../recipeMatching';
import { buildShoppingList, shoppingGroups } from '../shoppingList';
import { canCookWith, isCookableLot } from '../cookWith';
import { Ingredient, Recipe, RecipeIngredient } from '../../types';

const NOW = new Date(2026, 11, 11, 12, 0, 0);
const day = (o: number) => new Date(2026, 11, 11 + o, 12, 0, 0);

const lot = (id: string, name: string, quantity: number, unit: string, over: Partial<Ingredient> = {}): Ingredient => ({
  id, name, quantity, unit, expiryDate: null, manufactureDate: null, dateType: 'unknown', isSample: false, ...over,
});
const ing = (name: string, quantity: number | null, unit: string, measureText: string, optional = false): RecipeIngredient => ({
  name, quantity, unit, measureText, ...(optional ? { optional: true } : {}), allergenStatus: { type: 'free' },
});
const recipe = (id: string, title: string, ingredients: RecipeIngredient[]): Recipe => ({
  id, title, imageURL: null, cookingTimeMinutes: null, servings: null, steps: ['Cook.'], ingredients,
  sourceURL: null, sourceName: 'test', isDemo: true, nutrition: null,
});

const OMELETTE = recipe('o', 'Cheese omelette', [
  ing('Eggs', 3, 'pcs', '3 eggs'),
  ing('Cheese', 50, 'g', '50 g'),
  ing('Butter', 10, 'g', '10 g'),
]);
const run = (r: Recipe, inventory: Ingredient[], n: number) =>
  match([r], inventory, { thresholdN: n, pantryEnabled: true, allergyFilter: [], selectedNames: ['Eggs'] }, NOW);

const BASE = [lot('e', 'Eggs', 3, 'pcs'), lot('c', 'Cheese', 50, 'g')];

describe('buildShoppingList', () => {
  it('base: only 10 g of butter; eggs are selected, cheese is at home', () => {
    const list = buildShoppingList(run(OMELETTE, BASE, 1)[0], BASE, NOW);
    expect(list.selectedUsed).toEqual(['Eggs']);
    expect(list.alreadyHave).toEqual(['Cheese']);
    expect(list.toBuy.map(p => [p.name, p.buy])).toEqual([['Butter', [{ quantity: 10, unit: 'g' }]]]);
    expect(list.toCheck).toEqual([]);
  });

  it('cheese 20 g: 30 g cheese and 10 g butter; the recipe is absent at N=1 and present at N=2', () => {
    const inv = [lot('e', 'Eggs', 3, 'pcs'), lot('c', 'Cheese', 20, 'g')];
    expect(run(OMELETTE, inv, 1)).toEqual([]);
    const r = run(OMELETTE, inv, 2)[0];
    const list = buildShoppingList(r, inv, NOW);
    expect(list.toBuy.map(p => `${p.name} ${p.buy[0].quantity} ${p.buy[0].unit}`)).toEqual(['Cheese 30 g', 'Butter 10 g']);
    expect(list.toBuy[0].have).toEqual([{ quantity: 20, unit: 'g' }]);
    // same figures without a stock list (the card has none)
    const noStock = buildShoppingList(r);
    expect(noStock.toBuy[0].have).toEqual([{ quantity: 20, unit: 'g' }]);
  });

  it('shoppingGroups: engine groups plus To buy and Check quantity, no "Missing"', () => {
    const groups = shoppingGroups(run(OMELETTE, BASE, 1)[0]);
    expect(groups.map(g => [g.key, g.items])).toEqual([
      ['usesSelected', ['Eggs']],
      ['alsoUses', ['Cheese']],
      ['toBuy', ['Butter: 10 g']],
    ]);
  });

  it('unit that cannot be compared: Check quantity with the recipe measure, never a purchase or "enough"', () => {
    const r = recipe('s', 'Slice omelette', [ing('Eggs', 2, 'pcs', '2 eggs'), ing('Cheese', 2, 'slice', '2 slices')]);
    const list = buildShoppingList(run(r, BASE, 0)[0], BASE, NOW);
    expect(list.toBuy).toEqual([]);
    expect(list.toCheck.map(p => [p.name, p.recipeMeasure])).toEqual([['Cheese', '2 slices']]);
    expect(list.alreadyHave).toEqual([]);
    const groups = shoppingGroups(run(r, BASE, 0)[0]);
    expect(groups.map(g => g.key)).toEqual(['usesSelected', 'check']);
    expect(groups[1].items[0]).toMatch(/^Cheese \(2 slices\)/);
  });

  it('an optional product is never a required purchase', () => {
    const r = recipe('p', 'Parsley omelette', [
      ing('Eggs', 2, 'pcs', '2 eggs'),
      ing('Parsley', 5, 'g', '5 g', true),
    ]);
    const res = run(r, BASE, 0)[0];
    expect(res.missingCount).toBe(0);
    const list = buildShoppingList(res, BASE, NOW);
    expect(list.toBuy).toEqual([]);
    expect(list.optional.join(' ')).toMatch(/Parsley/);
  });

  it('a missing product with no usable amount is listed without an invented number', () => {
    const r = recipe('t', 'Truffle eggs', [ing('Eggs', 2, 'pcs', '2 eggs'), ing('Truffle', null, '', 'to taste')]);
    const list = buildShoppingList(run(r, BASE, 1)[0], BASE, NOW);
    expect(list.toBuy[0].buy).toEqual([]);
    expect(list.toBuy[0].amountUnknown).toBe(true);
    expect(shoppingGroups(run(r, BASE, 1)[0]).find(g => g.key === 'toBuy')?.items).toEqual([
      'Truffle: amount not stated in the recipe',
    ]);
  });

  it('two lines of one product are added: butter 10 g + 5 g gives 15 g to buy', () => {
    const r = recipe('b', 'Double butter', [ing('Eggs', 2, 'pcs', '2 eggs'), ing('Butter', 10, 'g', '10 g'), ing('Butter', 5, 'g', '5 g')]);
    const list = buildShoppingList(run(r, BASE, 1)[0], BASE, NOW);
    expect(list.toBuy[0].buy).toEqual([{ quantity: 15, unit: 'g' }]);
  });

  it('a product only in an expired Use by lot counts as missing, with the date note', () => {
    const inv = [lot('e', 'Eggs', 3, 'pcs'), lot('c', 'Cheese', 50, 'g', { expiryDate: day(-1), dateType: 'useby' })];
    const res = run(OMELETTE, inv, 2)[0];
    const list = buildShoppingList(res, inv, NOW);
    const cheese = list.toBuy.find(p => p.name === 'Cheese')!;
    expect(cheese.expiredOnly).toBe(true);
    expect(shoppingGroups(res).find(g => g.key === 'toBuy')?.items[0]).toMatch(/Cheese: 50 g \(your lot: use by date has passed\)/);
  });
});

describe('"Cook with this" rules', () => {
  it('only a highlighted lot that can still be cooked with gets the action', () => {
    expect(canCookWith(lot('a', 'Eggs', 3, 'pcs', { expiryDate: day(1), dateType: 'useby' }), NOW)).toBe(true);
    expect(canCookWith(lot('a', 'Eggs', 3, 'pcs', { expiryDate: day(0), dateType: 'useby' }), NOW)).toBe(true); // today stays
    expect(canCookWith(lot('a', 'Eggs', 3, 'pcs', { expiryDate: day(-1), dateType: 'useby' }), NOW)).toBe(false); // expired Use by
    expect(canCookWith(lot('a', 'Rice', 1, 'kg', { expiryDate: day(-1), dateType: 'bestbefore' }), NOW)).toBe(true); // passed Best before stays
    expect(canCookWith(lot('a', 'Eggs', 3, 'pcs', { expiryDate: day(9), dateType: 'useby' }), NOW)).toBe(false); // no ghost
    expect(canCookWith(lot('a', 'Eggs', 3, 'pcs'), NOW)).toBe(false); // no date
    expect(canCookWith(lot('a', 'Eggs', 0, 'pcs', { expiryDate: day(1), dateType: 'useby' }), NOW)).toBe(false);
    expect(canCookWith(lot('a', 'Eggs', 3, 'pcs', { expiryDate: day(1), dateType: 'useby', isSample: true }), NOW)).toBe(false);
  });

  it('isCookableLot refuses a missing lot', () => {
    expect(isCookableLot(undefined, NOW)).toBe(false);
    expect(isCookableLot(null, NOW)).toBe(false);
  });
});
