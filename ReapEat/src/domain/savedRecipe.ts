/**
 * Pure rules for Saved_Recipes (R12, Property 12). No React, no storage, no network.
 *
 * - `savedRecipeKey`: the storage key. TheMealDB ids are bare numbers ("52772"), so a second
 *   provider could reuse one. The key is prefixed with the provider: `themealdb:<id>`, or
 *   `demo:<id>` for a demo recipe. An id that already contains ":" is taken as prefixed. The
 *   stored Recipe keeps its original `id`, so cooking sessions and S07 keep working.
 * - `serializeRecipe` / `parseStoredRecipe`: the FULL Recipe as JSON, validated on the way back
 *   so a corrupt row can be skipped instead of crashing a screen.
 * - `recomputeSavedMatch`: the ingredient match against the CURRENT inventory. Never cached.
 * - `savedAllergenWarning`: a visible line when the recipe lists an allergen the user excluded.
 *   A saved recipe is never hidden. Nothing here says a recipe is safe.
 */
import {
  AllergenStatus,
  Ingredient,
  Recipe,
  RecipeIngredient,
  RecipeMatchResult,
} from '../types';
import { normalizeIngredientName } from './ingredientName';
import { hasFilteredAllergen, match } from './recipeMatching';

export const SAVED_NOT_SAVED_TEXT =
  'The recipe was not saved. Nothing was changed.';
export const SAVED_NOT_REMOVED_TEXT =
  'The recipe was not removed. Nothing was changed.';
export const SAVED_EMPTY_TEXT =
  'Nothing saved yet. Open a recipe and tap Save recipe.';
export const SAVED_LINK_NETWORK_NOTE = '(requires network)';
export const SAVED_MATCH_NOTE =
  'Checked against your fridge as it is right now.';

export function unreadableText(count: number): string {
  return count === 1
    ? 'One saved recipe could not be read.'
    : `${count} saved recipes could not be read.`;
}

export function savedRecipeKey(recipe: Pick<Recipe, 'id' | 'isDemo'>): string {
  if (recipe.id.includes(':')) {
    return recipe.id;
  }
  return `${recipe.isDemo ? 'demo' : 'themealdb'}:${recipe.id}`;
}

export function serializeRecipe(recipe: Recipe): string {
  return JSON.stringify(recipe);
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isStringOrNull = (v: unknown): boolean =>
  v === null || typeof v === 'string';

function validAllergenStatus(v: unknown): v is AllergenStatus {
  if (!isObject(v)) {
    return false;
  }
  if (v.type === 'known') {
    return (
      Array.isArray(v.allergens) &&
      v.allergens.every(a => typeof a === 'string')
    );
  }
  return v.type === 'free' || v.type === 'unknown';
}

function validAttribution(v: unknown): boolean {
  if (v === undefined) {
    return true;
  }
  if (!isObject(v)) {
    return false;
  }
  const photo = v.photo;
  const photoOk =
    photo === null ||
    (isObject(photo) &&
      typeof photo.author === 'string' &&
      typeof photo.license === 'string' &&
      isStringOrNull(photo.licenseURL) &&
      isStringOrNull(photo.sourceURL));
  return (
    typeof v.catalogId === 'string' &&
    typeof v.catalogVersion === 'string' &&
    isStringOrNull(v.sourceVersion) &&
    typeof v.textAuthors === 'string' &&
    typeof v.textLicense === 'string' &&
    isStringOrNull(v.textLicenseURL) &&
    isStringOrNull(v.changes) &&
    photoOk
  );
}

function validIngredient(v: unknown): v is RecipeIngredient {
  return (
    isObject(v) &&
    typeof v.name === 'string' &&
    (v.quantity === null ||
      (typeof v.quantity === 'number' && Number.isFinite(v.quantity))) &&
    typeof v.unit === 'string' &&
    (v.measureText === undefined || typeof v.measureText === 'string') &&
    (v.optional === undefined || typeof v.optional === 'boolean') &&
    (v.equivalents === undefined ||
      (Array.isArray(v.equivalents) &&
        v.equivalents.every(
          e =>
            isObject(e) &&
            typeof e.quantity === 'number' &&
            Number.isFinite(e.quantity) &&
            e.quantity > 0 &&
            typeof e.unit === 'string' &&
            e.unit !== '',
        ))) &&
    validAllergenStatus(v.allergenStatus)
  );
}

/** Throws when the text is not a usable Recipe. */
export function parseStoredRecipe(json: string): Recipe {
  const v: unknown = JSON.parse(json);
  if (
    !isObject(v) ||
    typeof v.id !== 'string' ||
    v.id === '' ||
    typeof v.title !== 'string' ||
    !isStringOrNull(v.imageURL) ||
    !Array.isArray(v.steps) ||
    !v.steps.every(s => typeof s === 'string') ||
    !Array.isArray(v.ingredients) ||
    !v.ingredients.every(validIngredient) ||
    !isStringOrNull(v.sourceURL) ||
    typeof v.sourceName !== 'string' ||
    typeof v.isDemo !== 'boolean' ||
    !validAttribution(v.attribution)
  ) {
    throw new Error('Stored recipe is not valid');
  }
  return v as unknown as Recipe;
}

/**
 * The match of a saved recipe against the inventory it is given now (expired Use by lots are
 * excluded by `match`, through the Date_Rules_Module). N and the allergy filter are neutral:
 * the recipe is never dropped. The allergen warning is separate (`savedAllergenWarning`).
 */
export function recomputeSavedMatch(
  recipe: Recipe,
  inventory: Ingredient[],
  pantryEnabled: boolean,
  now: Date,
): RecipeMatchResult {
  const [result] = match(
    [recipe],
    inventory,
    {
      thresholdN: Number.MAX_SAFE_INTEGER,
      pantryEnabled,
      allergyFilter: [],
      selectedNames: [],
    },
    now,
  );
  return result;
}

/** Names (as the recipe states them) of known allergens the user excluded, or null. */
export function savedAllergenWarning(
  recipe: Recipe,
  allergyFilter: string[],
): string | null {
  if (!hasFilteredAllergen(recipe, allergyFilter)) {
    return null;
  }
  const filter = new Set(
    allergyFilter.map(a => normalizeIngredientName(a)).filter(a => a !== ''),
  );
  const names: string[] = [];
  for (const ing of recipe.ingredients) {
    if (ing.allergenStatus.type !== 'known') {
      continue;
    }
    for (const a of ing.allergenStatus.allergens) {
      if (filter.has(normalizeIngredientName(a)) && !names.includes(a)) {
        names.push(a);
      }
    }
  }
  return `This recipe lists an allergen you excluded: ${names.join(', ')}.`;
}
