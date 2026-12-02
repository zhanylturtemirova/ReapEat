/**
 * Allergen list for Settings (S12, requirements 6 and 16). Pure: no React, no storage.
 *
 * KEY FORMAT. `UserPreferences.allergyFilter` holds plain lower-case strings. The recipe
 * matcher compares them with `normalizeIngredientName` on both sides (recipeMatching.ts
 * `lowerSet`, `hasFilteredAllergen`), so "Peanuts" and "peanut" are the same allergen. The 14
 * EU allergens use the keys below (lower case, no punctuation; "gluten" stands for "Cereals
 * containing gluten" because that is the word a provider would write). A custom allergen is
 * stored trimmed and lower-cased. Two entries are duplicates when their normalised forms match.
 *
 * Never relaxed automatically (R6.2): nothing in this file removes an entry except the
 * user's own explicit action.
 */
import { normalizeIngredientName } from './ingredientName';

export interface EuAllergen {
  key: string;
  label: string;
}

export const EU_ALLERGENS: readonly EuAllergen[] = [
  { key: 'gluten', label: 'Cereals containing gluten' },
  { key: 'crustaceans', label: 'Crustaceans' },
  { key: 'eggs', label: 'Eggs' },
  { key: 'fish', label: 'Fish' },
  { key: 'peanuts', label: 'Peanuts' },
  { key: 'soy', label: 'Soy' },
  { key: 'milk', label: 'Milk' },
  { key: 'tree nuts', label: 'Tree nuts' },
  { key: 'celery', label: 'Celery' },
  { key: 'mustard', label: 'Mustard' },
  { key: 'sesame', label: 'Sesame' },
  { key: 'sulphites', label: 'Sulphites' },
  { key: 'lupin', label: 'Lupin' },
  { key: 'molluscs', label: 'Molluscs' },
];

export const MAX_CUSTOM_ALLERGEN_LENGTH = 40;

export type CustomAllergenError = 'empty' | 'tooLong' | 'duplicate';

export const CUSTOM_ALLERGEN_ERROR_TEXT: Record<CustomAllergenError, string> = {
  empty: 'Type an allergen name first.',
  tooLong: `Use at most ${MAX_CUSTOM_ALLERGEN_LENGTH} characters.`,
  duplicate: 'This allergen is already in your list.',
};

const norm = (s: string) => normalizeIngredientName(s);

export function isAllergenSelected(
  filter: readonly string[],
  key: string,
): boolean {
  const k = norm(key);
  return filter.some(f => norm(f) === k);
}

/** Adds the key when absent, removes every entry with the same normalised form when present. */
export function toggleAllergen(
  filter: readonly string[],
  key: string,
): string[] {
  if (isAllergenSelected(filter, key)) {
    const k = norm(key);
    return filter.filter(f => norm(f) !== k);
  }
  return [...filter, key];
}

/** Entries of the filter that are not one of the 14 listed allergens. */
export function customAllergens(filter: readonly string[]): string[] {
  const listed = new Set(EU_ALLERGENS.map(a => norm(a.key)));
  return filter.filter(f => !listed.has(norm(f)));
}

export type AddCustomResult =
  | { ok: true; filter: string[]; added: string }
  | { ok: false; error: CustomAllergenError };

export function addCustomAllergen(
  filter: readonly string[],
  text: string,
): AddCustomResult {
  const value = text.trim().replace(/\s+/g, ' ').toLowerCase();
  if (value === '' || norm(value) === '') {
    return { ok: false, error: 'empty' };
  }
  if (value.length > MAX_CUSTOM_ALLERGEN_LENGTH) {
    return { ok: false, error: 'tooLong' };
  }
  if (isAllergenSelected(filter, value)) {
    return { ok: false, error: 'duplicate' };
  }
  // A listed allergen typed by hand is the same allergen: it must not be added twice either.
  if (EU_ALLERGENS.some(a => norm(a.key) === norm(value))) {
    return { ok: false, error: 'duplicate' };
  }
  return { ok: true, filter: [...filter, value], added: value };
}

export function removeAllergen(
  filter: readonly string[],
  entry: string,
): string[] {
  const k = norm(entry);
  return filter.filter(f => norm(f) !== k);
}

/** Shown ALWAYS in the allergen section. The only sentence allowed to contain "allergy-safe". */
export const ALLERGY_HONESTY_TEXT =
  'Reap & Eat never says a recipe is allergy-safe. Recipe sources often do not list allergens, so recipes are shown with a warning when allergen information is incomplete.';

/** The current limit of the filter, stated truthfully. Update when the source changes. */
export const ALLERGY_LIMIT_TEXT =
  'TheMealDB, the current recipe source, provides no allergen data, so this filter cannot remove any recipe yet.';
