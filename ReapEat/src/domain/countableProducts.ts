/**
 * DRAFT, AWAITING OWNER REVIEW. Not a confirmed list.
 *
 * Products that are bought and counted as whole pieces. A recipe line whose measure is a bare
 * number ("2", or "3 Large" with no product word) is read as that many pieces ("pcs") ONLY when
 * the product is on this list. For any other product a bare number is an unknown quantity
 * (unverifiedReason 'noQuantity'): "2" of flour could be anything.
 *
 * An explicit count word is not covered by this list: "2 eggs", "3 large eggs", "2 pieces" are
 * pieces for any product (see measureParser.ts).
 *
 * Garlic is left out on purpose: "cloves" is ambiguous (a garlic clove, or the spice).
 *
 * Entries are normalised names (normalizeIngredientName: lower case, singular). Matching is by
 * equality of the whole normalised name, never by containment, so "egg noodles" is not countable.
 */
import { normalizeIngredientName } from './ingredientName';

export const COUNTABLE_PRODUCT_NAMES: readonly string[] = [
  'egg',
  'onion',
  'red onion',
  'potato',
  'sweet potato',
  'carrot',
  'tomato',
  'lemon',
  'lime',
  'apple',
  'banana',
  'avocado',
  'cucumber',
  'courgette',
  'zucchini',
  'bell pepper',
  'red pepper',
  'green pepper',
  'yellow pepper',
  'cabbage',
  'white cabbage',
  'red cabbage',
  'aubergine',
  'eggplant',
  'chicken breast',
  'chicken thigh',
  'shallot',
  'leek',
];

const COUNTABLE_SET = new Set(COUNTABLE_PRODUCT_NAMES);

/** True when a bare number for this product means a number of pieces. */
export function isCountableProduct(name: string | null | undefined): boolean {
  if (typeof name !== 'string') {
    return false;
  }
  const key = normalizeIngredientName(name);
  return key !== '' && COUNTABLE_SET.has(key);
}
