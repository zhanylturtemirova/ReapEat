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
    ['2', { quantity: 2, unit: 'pcs' }],
    ['1 small', { quantity: 1, unit: 'pcs' }],
    ['2 sliced', { quantity: 2, unit: 'pcs' }],
    ['1 Sprig', { quantity: 1, unit: 'sprig' }],
    ['0.5 l', { quantity: 0.5, unit: 'l' }],
    ['1  bunch', { quantity: 1, unit: 'bunch' }],
    ['1 handful', { quantity: 1, unit: 'handful' }],
    ['2 medium', { quantity: 2, unit: 'pcs' }],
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
