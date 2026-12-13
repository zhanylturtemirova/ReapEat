import { normalizeIngredientName, isPantryStaple } from '../ingredientName';
import { parseMeasure } from '../measureParser';

describe('parseMeasure (real TheMealDB measure strings)', () => {
  const cases: [string, { quantity: number; unit: string } | null][] = [
    ['3 tbsp', { quantity: 3, unit: 'tbsp' }],
    ['2 tblsp ', { quantity: 2, unit: 'tbsp' }],
    ['3/4 cup', { quantity: 0.75, unit: 'cup' }],
    ['1 1/2 cups ', { quantity: 1.5, unit: 'cup' }],
    ['3 Cups', { quantity: 3, unit: 'cup' }],
    ['8 cloves chopped', { quantity: 8, unit: 'clove' }],
    ['3 400g Cans', { quantity: 3, unit: 'can' }],
    ['2 tubs', { quantity: 2, unit: 'tub' }],
    ['85g', { quantity: 85, unit: 'g' }],
    ['1kg', { quantity: 1, unit: 'kg' }],
    ['100g ', { quantity: 100, unit: 'g' }],
    ['100ml', { quantity: 100, unit: 'ml' }],
    ['400g', { quantity: 400, unit: 'g' }],
    // Bare numbers and size words alone are unknown without a countable product (see below).
    ['2', null],
    ['1 small', null],
    ['2 sliced', null],
    ['1 Sprig', { quantity: 1, unit: 'sprig' }],
    ['0.5 l', { quantity: 0.5, unit: 'l' }],
    ['1  bunch', { quantity: 1, unit: 'bunch' }],
    ['1 handful', { quantity: 1, unit: 'handful' }],
    ['2 medium', null],
    ['1/2 tsp', { quantity: 0.5, unit: 'tsp' }],
    ['½ cup', { quantity: 0.5, unit: 'cup' }],
    ['¼ tsp', { quantity: 0.25, unit: 'tsp' }],
    ['¾ cup', { quantity: 0.75, unit: 'cup' }],
    ['1½ cups', { quantity: 1.5, unit: 'cup' }],
    ['1 ½ cups', { quantity: 1.5, unit: 'cup' }],
    ['⅓ cup', { quantity: 1 / 3, unit: 'cup' }],
    ['⅔ cup', { quantity: 2 / 3, unit: 'cup' }],
    ['2 ⅓ cups', { quantity: 2 + 1 / 3, unit: 'cup' }],
    ['1 to 2 cups', null],
    ['1½-2 cups', null],
    ['1/2-1 cup', null],
    ['Bunch', null],
    ['pinch', null],
    ['Pinch', null],
    ['Topping', null],
    ['to taste', null],
    ['2-3', null],
    ['0', null],
    ['', null],
    ['   ', null],
  ];
  it.each(cases)('%j', (text, expected) => {
    expect(parseMeasure(text)).toEqual(expected);
  });

  it('returns null for null and undefined', () => {
    expect(parseMeasure(null)).toBeNull();
    expect(parseMeasure(undefined)).toBeNull();
  });
});

describe('parseMeasure: count rule (owner decision)', () => {
  it.each([
    ['2', 'Eggs', { quantity: 2, unit: 'pcs' }],
    ['3 Large', 'Egg', { quantity: 3, unit: 'pcs' }],
    ['1 small', 'Red Onion', { quantity: 1, unit: 'pcs' }],
    ['2', 'Chicken Breasts', { quantity: 2, unit: 'pcs' }],
    ['2 eggs', 'Eggs', { quantity: 2, unit: 'pcs' }],
    ['3 large eggs', 'Eggs', { quantity: 3, unit: 'pcs' }],
    ['2 red onions', 'Red Onion', { quantity: 2, unit: 'pcs' }],
    ['2', 'Flour', null],
    ['3 Large', 'Flour', null],
    ['2', 'Garlic', null],
    ['2', 'Egg noodles', null],
    ['2', undefined, null],
    ['4 pieces', 'Flour', { quantity: 4, unit: 'pcs' }],
    ['3 cloves', 'Garlic', { quantity: 3, unit: 'clove' }],
    ['200 g', 'Egg', { quantity: 200, unit: 'g' }],
  ])('%j for %j', (text, name, expected) => {
    expect(parseMeasure(text, name)).toEqual(expected);
  });
});
describe('countable products list', () => {
  it('has the reviewed names and leaves out garlic', () => {
    const { COUNTABLE_PRODUCT_NAMES, isCountableProduct } = require('../countableProducts');
    expect(COUNTABLE_PRODUCT_NAMES).toHaveLength(28);
    for (const n of ['Eggs', 'Tomatoes', 'Yellow Peppers', 'Chicken Thighs', 'Leeks', 'Zucchini', 'Eggplant']) {
      expect(isCountableProduct(n)).toBe(true);
    }
    for (const n of ['Garlic', 'Garlic cloves', 'Cloves', 'Flour', '', null]) {
      expect(isCountableProduct(n)).toBe(false);
    }
  });
});
describe('normalizeIngredientName', () => {
  it('folds case, plurals and underscores', () => {
    expect(normalizeIngredientName('Chicken Breasts')).toBe('chicken breast');
    expect(normalizeIngredientName('chicken_breast')).toBe('chicken breast');
    expect(normalizeIngredientName('  Eggs ')).toBe('egg');
    expect(normalizeIngredientName('Tomatoes')).toBe('tomato');
    expect(normalizeIngredientName('Berries')).toBe('berry');
    expect(normalizeIngredientName('Spinach (fresh)')).toBe('spinach');
  });
  it('does not fold distinct products', () => {
    expect(normalizeIngredientName('Chicken Stock')).not.toBe(
      normalizeIngredientName('Chicken'),
    );
    expect(normalizeIngredientName('Couscous')).toBe('couscous');
    expect(normalizeIngredientName('')).toBe('');
  });
});

describe('isPantryStaple', () => {
  it('knows oil, salt, pepper, sugar, water and their simple variants', () => {
    for (const n of [
      'Salt',
      'Olive Oil',
      'Sea Salt',
      'Black Pepper',
      'Pepper',
      'Sugar',
      'Water',
    ]) {
      expect(isPantryStaple(n)).toBe(true);
    }
  });
  it('does not treat vegetables or other products as staples', () => {
    for (const n of [
      'Peppers',
      'Red Pepper',
      'Sugar Snap Peas',
      'Water Chestnut',
      'Spinach',
      '',
    ]) {
      expect(isPantryStaple(n)).toBe(false);
    }
  });
});
