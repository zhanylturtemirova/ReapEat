/**
 * The countable rule: a bare number is pcs only when the WHOLE normalised product name is on the list.
 * The table below is IDENTICAL to CASES in the research folder's
 * data05-admission/tests/test_countable.py (Python admission script). Change both together.
 */
import { COUNTABLE_PRODUCT_NAMES, isCountableProduct } from '../countableProducts';
import { parseMeasure } from '../measureParser';

const CASES: Array<[string | null, boolean]> = [
  ['egg', true], ['Eggs', true], ['onion', true], ['red onion', true], ['Potatoes', true], ['sweet potato', true],
  ['russet potato', false], ['egg noodles', false], ['egg noodle', false], ['egg yolk', false], ['egg white', false],
  ['Tomatoes', true], ['cherry tomato', false], ['tomato paste', false], ['garlic', false], ['clove', false],
  ['green onion', false], ['spring onion', false], ['scallion', false], ['bell pepper', true],
  ['red bell pepper', false], ['pepper', false], ['red pepper', true], ['Chicken breasts', true], ['chicken', false],
  ['chicken stock', false], ['white cabbage', true], ['cabbage', true], ['savoy cabbage', false], ['Leeks', true],
  ['lemon juice', false], ['lime', true], ['Zucchini', true], ['', false], [null, false],
];

describe('countable rule: whole-name match', () => {
  it.each(CASES)('isCountableProduct(%p) is %p', (name, expected) => {
    expect(isCountableProduct(name)).toBe(expected);
  });

  it('the list has exactly 28 names', () => {
    expect(COUNTABLE_PRODUCT_NAMES).toHaveLength(28);
  });

  it('a bare number is pcs for a listed name and unknown for a name that only ends with one', () => {
    expect(parseMeasure('2', 'Potatoes')).toEqual({ quantity: 2, unit: 'pcs' });
    expect(parseMeasure('2', 'russet potato')).toBeNull();
    expect(parseMeasure('3 Large', 'egg noodles')).toBeNull();
  });
});

describe('dried, canned and similar words in the measure text are never pcs', () => {
  const GUARD: Array<[string, string, boolean]> = [
    ['8 dried limes', 'lime', false],
    ['2 canned tomatoes', 'tomato', false],
    ['2 large frozen onions', 'onion', false],
    ['3 pickled', 'cucumber', false],
    ['3 limes', 'lime', true],
    ['2 large onions', 'onion', true],
  ];
  it.each(GUARD)('%p for %p gives pcs: %p', (text, product, pcs) => {
    expect(parseMeasure(text, product)).toEqual(pcs ? { quantity: expect.any(Number), unit: 'pcs' } : null);
  });

  it('an explicit unit is not affected', () => {
    expect(parseMeasure('2 tsp dried', 'oregano')).toEqual({ quantity: 2, unit: 'tsp' });
    expect(parseMeasure('½ tsp ground', 'cinnamon')).toEqual({ quantity: 0.5, unit: 'tsp' });
  });
});
