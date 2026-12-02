/**
 * Parses TheMealDB free-text measures ("3 tbsp", "1 1/2 cups ", "3 400g Cans", "Bunch").
 * Pure. Returns null when there is no usable number: the line is then "quantity not verified"
 * (R28.7) and is never treated as available or as missing by this parser.
 *
 * No servings scaling and no guessing: "to taste", "pinch", "Bunch", "Topping" and ranges
 * such as "2-3" return null.
 */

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

/** null when the text has no usable quantity or the quantity is not positive. */
export function parseMeasure(
  text: string | null | undefined,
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
    return rest === '' ? { quantity: lead.value, unit: 'pcs' } : null;
  }
  const w = word[1].toLowerCase();
  if (UNIT_ALIASES[w] !== undefined) {
    return { quantity: lead.value, unit: UNIT_ALIASES[w] };
  }
  // "2 sliced", "1 small": a count with a descriptor, not a unit.
  if (COUNT_DESCRIPTORS.has(w)) {
    return { quantity: lead.value, unit: 'pcs' };
  }
  // Any other word is kept as its own unit; it will not compare with g, ml or pcs.
  return { quantity: lead.value, unit: w };
}
