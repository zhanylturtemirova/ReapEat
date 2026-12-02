/**
 * Ingredient name normalisation, shared by recipe matching and the future ProductMatcher.
 * Pure: no React, no native modules. No normaliser existed before this file.
 *
 * Two names match only when their normalised forms are equal. There is no fuzzy matching:
 * "chicken stock" never matches "chicken". Plural endings are folded so that
 * "Chicken Breasts" matches "chicken breast", and underscores (TheMealDB search style,
 * "chicken_breast") become spaces.
 */

function cleanName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .replace(/[_\-/]+/g, ' ')
    .replace(/[^a-z0-9 ]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function singular(word: string): string {
  if (word.length <= 3) {
    return word;
  }
  if (word.endsWith('ies')) {
    return `${word.slice(0, -3)}y`;
  }
  if (word.endsWith('oes')) {
    return word.slice(0, -2);
  }
  if (word.endsWith('ss') || word.endsWith('us') || word.endsWith('is')) {
    return word;
  }
  if (word.endsWith('s')) {
    return word.slice(0, -1);
  }
  return word;
}

/** Lower case, punctuation removed, each word reduced to its singular form. "" for a blank name. */
export function normalizeIngredientName(name: string): string {
  return cleanName(name)
    .split(' ')
    .filter(w => w.length > 0)
    .map(singular)
    .join(' ');
}

// ---------------------------------------------------------------------------------------
// Product names (ProductMatcher, task 39.1). Separate from the recipe normaliser above, which
// removes every non-ASCII letter and so turns "Schmelzkäse" into "schmelzkse".

const DIACRITIC_MAP: Record<string, string> = {
  à: 'a',
  á: 'a',
  â: 'a',
  ã: 'a',
  ä: 'a',
  å: 'a',
  ā: 'a',
  ă: 'a',
  ą: 'a',
  ç: 'c',
  ć: 'c',
  č: 'c',
  ď: 'd',
  è: 'e',
  é: 'e',
  ê: 'e',
  ë: 'e',
  ě: 'e',
  ē: 'e',
  ę: 'e',
  ì: 'i',
  í: 'i',
  î: 'i',
  ï: 'i',
  ı: 'i',
  ł: 'l',
  ñ: 'n',
  ń: 'n',
  ň: 'n',
  ò: 'o',
  ó: 'o',
  ô: 'o',
  õ: 'o',
  ö: 'o',
  ø: 'o',
  ő: 'o',
  ř: 'r',
  ś: 's',
  š: 's',
  ş: 's',
  ť: 't',
  ù: 'u',
  ú: 'u',
  û: 'u',
  ü: 'u',
  ů: 'u',
  ű: 'u',
  ý: 'y',
  ÿ: 'y',
  ž: 'z',
  ź: 'z',
  ż: 'z',
  ß: 'ss',
  æ: 'ae',
  œ: 'oe',
};

/**
 * Lower case, then every known accented letter becomes its base letter ("ä" gives "a", "ß" gives
 * "ss"). Uses a table, not String.normalize, so the result does not depend on the JS engine.
 * An umlaut becomes a plain letter (not "ae"), because Vision loses the accent on capitals
 * ("SCHMELZKASE" for "SCHMELZKÄSE").
 */
export function foldDiacritics(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\u0020-\u007e]/g, ch => DIACRITIC_MAP[ch] ?? ch);
}

const SIZE_TOKEN =
  /(^|[^a-z0-9])(?:[e\u212e]\s*)?\d+(?:[.,]\d+)?\s*(?:kg|mg|g|ml|cl|dl|l|stk|pcs)(?![a-z])/g;
const PERCENT_TOKEN = /(^|[^a-z0-9])\d+(?:[.,]\d+)?\s*%/g;

/**
 * Tokens of a product name: lower case, accents folded, size tokens ("250 g", "1l", "e 500 ml",
 * "3,5%") dropped, punctuation removed, each word reduced to its singular form.
 * Pure string work. No fuzzy matching, no translation.
 */
export function productNameTokens(name: string): string[] {
  return foldDiacritics(name)
    .replace(SIZE_TOKEN, '$1 ')
    .replace(SIZE_TOKEN, '$1 ')
    .replace(PERCENT_TOKEN, '$1 ')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter(w => w.length > 0)
    .map(singular);
}

/** The tokens of `productNameTokens` joined by single spaces. "" for a blank name. */
export function normalizeProductName(name: string): string {
  return productNameTokens(name).join(' ');
}

/**
 * Pantry staples (recipe-rules.md: oil, salt, pepper, sugar, water). The list is a proposal
 * the author has not confirmed. "Olive oil" and "sea salt" count by their last word.
 * Pepper counts only as plain pepper, because "peppers" and "red pepper" are vegetables.
 */
export const PANTRY_STAPLE_WORDS = ['oil', 'salt', 'sugar', 'water'] as const;
const PEPPER_STAPLES = ['pepper', 'black pepper', 'white pepper'];

/** Staple names for display in Settings, built from the two lists above (one source). */
export const PANTRY_STAPLE_NAMES: readonly string[] = [
  ...PANTRY_STAPLE_WORDS,
  PEPPER_STAPLES[0],
];

export function isPantryStaple(name: string): boolean {
  const cleaned = cleanName(name);
  if (cleaned === '') {
    return false;
  }
  if (PEPPER_STAPLES.includes(cleaned)) {
    return true;
  }
  const words = cleaned.split(' ');
  const last = words[words.length - 1];
  return (PANTRY_STAPLE_WORDS as readonly string[]).includes(last);
}
