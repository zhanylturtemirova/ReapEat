/**
 * Parses TheMealDB free-text measures ("3 tbsp", "1 1/2 cups ", "3 400g Cans", "Bunch").
 * Pure. Returns null when there is no usable number: the line is then "quantity not verified"
 * (R28.7) and is never treated as available or as missing by this parser.
 *
 * No servings scaling and no guessing: "to taste", "pinch", "Bunch", "Topping" and ranges
 * such as "2-3" return null.
 */

import { isCountableProduct } from './countableProducts';
import { normalizeIngredientName } from './ingredientName';

export const QUANTITY_NOT_VERIFIED = 'quantity not verified';

export interface ParsedMeasure {
  quantity: number;
  /** Normalised unit: "g", "kg", "ml", "l", "pcs" (a bare count) or a lower-case word such as "tbsp". */
  unit: string;
}

const UNIT_ALIASES: Record<string, string> = {
  g: 'g',
  gram: 'g',
  grams: 'g',
  gr: 'g',
  kg: 'kg',
  kilo: 'kg',
  kilos: 'kg',
  kilogram: 'kg',
  kilograms: 'kg',
  ml: 'ml',
  millilitre: 'ml',
  millilitres: 'ml',
  milliliter: 'ml',
  milliliters: 'ml',
  l: 'l',
  litre: 'l',
  litres: 'l',
  liter: 'l',
  liters: 'l',
  tbsp: 'tbsp',
  tblsp: 'tbsp',
  tbs: 'tbsp',
  tablespoon: 'tbsp',
  tablespoons: 'tbsp',
  tsp: 'tsp',
  teaspoon: 'tsp',
  teaspoons: 'tsp',
  cup: 'cup',
  cups: 'cup',
  oz: 'oz',
  ounce: 'oz',
  ounces: 'oz',
  lb: 'lb',
  lbs: 'lb',
  pound: 'lb',
  pounds: 'lb',
  clove: 'clove',
  cloves: 'clove',
  sprig: 'sprig',
  sprigs: 'sprig',
  can: 'can',
  cans: 'can',
  tin: 'can',
  tins: 'can',
  tub: 'tub',
  tubs: 'tub',
  pot: 'pot',
  pots: 'pot',
  slice: 'slice',
  slices: 'slice',
  pack: 'pack',
  packs: 'pack',
  packet: 'pack',
  packets: 'pack',
  bunch: 'bunch',
  bunches: 'bunch',
  handful: 'handful',
  head: 'head',
  heads: 'head',
  piece: 'pcs',
  pieces: 'pcs',
  pc: 'pcs',
  pcs: 'pcs',
  x: 'pcs',
};

const COUNT_DESCRIPTORS = new Set([
  'small',
  'medium',
  'large',
  'big',
  'whole',
  'ripe',
  'sliced',
  'chopped',
  'diced',
  'minced',
  'grated',
  'peeled',
  'fresh',
  'finely',
  'roughly',
]);

/**
 * A measure that says dried, canned, tinned, ground, powdered, pickled or frozen is not a count of the
 * fresh product: "8 dried limes" must not become 8 pcs of Lime. Same words as the catalog admission
 * script (research folder, NOT_FRESH). Applies only where a count would be assumed; an explicit unit
 * ("2 tsp dried") is unaffected.
 */
const NOT_FRESH = /\b(dried|dry|canned|tinned|ground|powdered|pickled|frozen)\b/i;
/** Normalises a unit word. Unknown words are returned lower-cased and trimmed. */
export function normalizeUnit(unit: string): string {
  const u = unit.trim().toLowerCase().replace(/\.$/, '');
  if (u === '') {
    return 'pcs';
  }
  return UNIT_ALIASES[u] ?? u;
}

const VULGAR: Record<string, number> = {
  '½': 0.5,
  '¼': 0.25,
  '¾': 0.75,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
};

/** Reads a leading number: "1 1/2", "3/4", "0.5", "2", "1½". Returns it with the rest of the text. */
function readLeadingNumber(
  text: string,
): { value: number; rest: string } | null {
  let m = /^(\d+)\s+(\d+)\/(\d+)(?![\d/])\s*/.exec(text);
  if (m && Number(m[3]) !== 0) {
    return {
      value: Number(m[1]) + Number(m[2]) / Number(m[3]),
      rest: text.slice(m[0].length),
    };
  }
  m = /^(\d+)\/(\d+)(?![\d/])\s*/.exec(text);
  if (m && Number(m[2]) !== 0) {
    return {
      value: Number(m[1]) / Number(m[2]),
      rest: text.slice(m[0].length),
    };
  }
  m = /^(\d+)?\s*([½¼¾⅓⅔])\s*/.exec(text);
  if (m) {
    return {
      value: Number(m[1] ?? 0) + VULGAR[m[2]],
      rest: text.slice(m[0].length),
    };
  }
  m = /^(\d+(?:[.,]\d+)?|[.,]\d+)\s*/.exec(text);
  if (m) {
    return {
      value: Number(m[1].replace(',', '.')),
      rest: text.slice(m[0].length),
    };
  }
  return null;
}

/**
 * null when the text has no usable quantity or the quantity is not positive.
 *
 * Count rule (owner decision): an explicit count word ("2 eggs", "3 large eggs", "2 pieces")
 * is pcs. A bare number, or a number with only a size word ("2", "3 Large"), is pcs only when
 * `productName` is on the reviewed countable list (countableProducts.ts); otherwise null
 * (unknown quantity). Without a product name a bare number is therefore null.
 */
export function parseMeasure(
  text: string | null | undefined,
  productName?: string | null,
): ParsedMeasure | null {
  if (typeof text !== 'string') {
    return null;
  }
  const t = text.trim();
  if (t === '') {
    return null;
  }
  const lead = readLeadingNumber(t);
  if (lead === null || !Number.isFinite(lead.value) || lead.value <= 0) {
    return null;
  }
  const rest = lead.rest;
  const notFresh = NOT_FRESH.test(rest);
  // A range such as "2-3" or "2 to 3" is not one quantity.
  if (/^(-|–|to\b|or\b)/i.test(rest)) {
    return null;
  }
  // "3 400g Cans": 3 cans (the 400 g pack size is not multiplied in).
  const pack = /^\d+(?:\.\d+)?\s*(?:g|kg|ml|l|oz)\b\.?\s*(\w+)?/i.exec(rest);
  if (pack) {
    return { quantity: lead.value, unit: normalizeUnit(pack[1] ?? 'pcs') };
  }
  // Attached unit: "85g", "1kg", "100ml".
  const word = /^([a-zA-Z]+)\.?(?:\s|$)/.exec(rest);
  if (word === null) {
    return rest === '' ? bareCount(lead.value, productName) : null;
  }
  const w = word[1].toLowerCase();
  if (UNIT_ALIASES[w] !== undefined) {
    return { quantity: lead.value, unit: UNIT_ALIASES[w] };
  }
  // "2 sliced", "1 small", "3 large eggs": descriptors are not units. What is left decides.
  if (COUNT_DESCRIPTORS.has(w)) {
    const left = rest
      .split(/\s+/)
      .filter(x => x !== '' && !COUNT_DESCRIPTORS.has(x.toLowerCase()))
      .join(' ');
    if (left === '') {
      return notFresh ? null : bareCount(lead.value, productName);
    }
    return !notFresh && namesProduct(left, productName)
      ? { quantity: lead.value, unit: 'pcs' }
      : null;
  }
  // "2 eggs": the product's own name used as the count word.
  if (!notFresh && namesProduct(rest, productName)) {
    return { quantity: lead.value, unit: 'pcs' };
  }
  // "8 dried limes": not a count of the fresh product and not a unit either.
  if (notFresh && NOT_FRESH.test(w)) {
    return null;
  }
  // Any other word is kept as its own unit; it will not compare with g, ml or pcs.
  return { quantity: lead.value, unit: w };
}

/** A bare number: pieces only for a reviewed countable product, else unknown. */
function bareCount(quantity: number, productName?: string | null): ParsedMeasure | null {
  return isCountableProduct(productName) ? { quantity, unit: 'pcs' } : null;
}

/** True when the words after the number are the product's own name ("eggs" for Egg). */
function namesProduct(words: string, productName?: string | null): boolean {
  if (typeof productName !== 'string') {
    return false;
  }
  const a = normalizeIngredientName(words);
  const b = normalizeIngredientName(productName);
  return a !== '' && b !== '' && (a === b || a.endsWith(` ${b}`) || b.endsWith(` ${a}`));
}
